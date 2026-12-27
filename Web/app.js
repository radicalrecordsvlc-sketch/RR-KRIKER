'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const FACTORY_COUNT=$('#presets').options.length; // factory presets in the selector; the USER · MODIFIED entry is appended after them
// Small, self-contained adapter for JUCE native function messages.
if(window.__JUCE__?.postMessage&&!window.__JUCE__.backend){const listeners=new Map();window.__JUCE__.backend={addEventListener(e,fn){if(!listeners.has(e))listeners.set(e,[]);listeners.get(e).push(fn)},emitEvent(event,payload){window.__JUCE__.postMessage(JSON.stringify({eventId:event,payload}))},emitByBackend(e,payload){for(const fn of listeners.get(e)||[])fn(JSON.parse(payload))}}}
const hosted=!!window.__JUCE__?.backend,pending=new Map();let sequence=0;
if(hosted)window.__JUCE__.backend.addEventListener('__juce__complete',({promiseId,result})=>{const task=pending.get(promiseId);if(task){clearTimeout(task.timer);task.resolve(result);pending.delete(promiseId)}});
function native(name,...params){if(!hosted)return Promise.resolve(null);return new Promise((resolve,reject)=>{const id=sequence++,timer=setTimeout(()=>{pending.delete(id);reject(Error('Sin respuesta del motor'))},5000);pending.set(id,{resolve,reject,timer});window.__JUCE__.backend.emitEvent('__juce__invoke',{name,params,resultId:id})})}
function call(...args){return native(...args).catch(e=>{status(e.message,true);return null})}
const schema=window.STING_SCHEMA,specs=Object.fromEntries(schema.map(s=>[s.id,s])),state=Object.fromEntries(schema.map(s=>[s.id,s.def]));
Object.assign(state,{tempo:140,voices:0,peak:0,peakL:0,peakR:0,midiActivity:0,patch:0,scope:[]});
let lastMidi=0,midiUntil=0,maximumScale=1.5;
const suspendGestures=new Set();
const knobs=new Map(),editing=new Set(),dirty=new Set(schema.map(s=>s.id)),localUntil=new Map();
const labels={cut:'CUT',res:'RES',env:'ENV',coarse1:'CRS',coarse2:'CRS',fine1:'FINE',fine2:'FINE',sub:'AMT',pw:'PW',fm:'FM',l1Amt:'AMT',l1Rate:'SPD',l2Amt:'AMT',l2Rate:'SPD',attack:'ATT',decay:'DEC',sustain:'SUS',release:'REL',fAttack:'ATT',fDecay:'DEC',fSustain:'SUS',fRelease:'REL',drive:'DRV',tone:'TONE',volume:'MASTER',glide:'GLIDE',velocity:'VEL'};
const linked={attack:'fAttack',decay:'fDecay',sustain:'fSustain',release:'fRelease',fAttack:'attack',fDecay:'decay',fSustain:'sustain',fRelease:'release'};
function norm(id,value=state[id]){const s=specs[id];return id==='cut'?clamp(Math.log(value/s.min)/Math.log(s.max/s.min),0,1):Math.pow(clamp((value-s.min)/(s.max-s.min),0,1),s.skew)}
function value(id,n){const s=specs[id],v=id==='cut'?s.min*Math.pow(s.max/s.min,clamp(n,0,1)):s.min+(s.max-s.min)*Math.pow(clamp(n,0,1),1/s.skew);return clamp(Math.round(v/s.step)*s.step,s.min,s.max)}
function text(id,v=state[id]){const s=specs[id];if(s.choices)return s.choices.split('|')[Math.round(v)];if(s.unit==='Hz')return v>=1000?(v/1000).toFixed(2)+' kHz':v.toFixed(v<10?2:0)+' Hz';if(s.unit==='s')return v<1?(v*1000).toFixed(v<.01?1:0)+' ms':v.toFixed(2)+' s';if(s.unit==='ct')return (v>0?'+':'')+v.toFixed(1)+' ct';if(s.unit==='st')return (v>0?'+':'')+v.toFixed(Math.abs(v-Math.round(v))>.0005?2:0)+' st';if(s.unit==='dB')return v.toFixed(1)+' dB';if(s.unit==='oct')return v.toFixed(2)+' oct';return Math.round(v*100)+'%'}
function status(msg,bad=false){const el=$('#connection');if(el.textContent!==msg)el.textContent=msg;el.classList.toggle('preview-warning',bad)}
function hint(id){$('#hint').textContent=id==='glide'?('GLIDE · '+text(id)+(state.mode?' · '+(state.legato?'Solo notas solapadas':'Portamento entre notas'):' · Activa MONO para deslizar notas')):specs[id].name+' · '+text(id)}
function gesture(id,action,link=true){call('parameter',id,action);if(link&&state.link&&linked[id])call('parameter',linked[id],action)}
function set(id,v,link=true){const s=specs[id];if(!s||!Number.isFinite(v))return;v=clamp(Math.round(v/s.step)*s.step,s.min,s.max);state[id]=v;state.patch=-1;dirty.add(id);localUntil.set(id,performance.now()+240);call('parameter',id,v);if(link&&state.link&&linked[id])set(linked[id],v,false);render()}
function discrete(id,v){gesture(id,'begin');set(id,v);gesture(id,'end')}
function makeKnob(id,parent){const s=specs[id],el=document.createElement('div');el.className='knob';el.dataset.knob=id;
 const canvas=document.createElement('canvas');canvas.width=160;canvas.height=160;const range=document.createElement('input');range.className='knob-input';range.type='range';range.min='0';range.max='1';range.step='.00001';range.value=norm(id);range.setAttribute('aria-label',s.name);range.title=s.name+' · Doble clic: INIT · Clic derecho: escribir valor';
 const label=document.createElement('span');label.className='knob-label';label.textContent=labels[id]||id;const output=document.createElement('output');el.append(canvas,range,label,output);parent.append(el);knobs.set(id,{el,canvas,range,output});
 let drag=null;
 range.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();range.focus();range.setPointerCapture(e.pointerId);drag={y:e.clientY,n:norm(id),pointer:e.pointerId};editing.add(id);gesture(id,'begin');hint(id)});
 range.addEventListener('pointermove',e=>{if(!drag)return;const scale=window.innerWidth/1180;set(id,value(id,drag.n+(drag.y-e.clientY)/(220*scale)*(e.shiftKey?.15:1)));hint(id)});
 const finish=()=>{if(!drag)return;const pointer=drag.pointer;drag=null;editing.delete(id);gesture(id,'end');if(range.hasPointerCapture(pointer))range.releasePointerCapture(pointer)};suspendGestures.add(finish);
 range.addEventListener('pointerup',finish);range.addEventListener('pointercancel',finish);range.addEventListener('lostpointercapture',e=>{if(drag)finish(e)});
 range.addEventListener('dblclick',e=>{e.preventDefault();discrete(id,s.def);hint(id)});
 range.addEventListener('input',()=>{if(!drag)discrete(id,value(id,+range.value));hint(id)});
 range.addEventListener('wheel',e=>{e.preventDefault();discrete(id,value(id,norm(id)+(e.deltaY<0?1:-1)*(e.shiftKey?.001:.01)));hint(id)},{passive:false});
 range.addEventListener('contextmenu',e=>{e.preventDefault();if(el.querySelector('.value-entry'))return;const entry=document.createElement('input');entry.type='number';entry.className='value-entry';entry.value=state[id];entry.min=s.min;entry.max=s.max;entry.step=s.step;entry.setAttribute('aria-label','Valor '+s.name);el.append(entry);entry.focus();entry.select();let cancelled=false;entry.addEventListener('keydown',ev=>{ev.stopPropagation();if(ev.key==='Enter')entry.blur();if(ev.key==='Escape'){cancelled=true;entry.blur()}});entry.addEventListener('blur',()=>{if(!cancelled&&entry.value!==''&&Number.isFinite(+entry.value))discrete(id,+entry.value);entry.remove()},{once:true})});
 el.addEventListener('mouseenter',()=>hint(id));
}
for(const [parent,ids]of [['#filter-knobs',['cut','res','env']],['#osc1 .knob-row',['coarse1','fine1']],['#osc2 .knob-row',['coarse2','fine2']],['#osc3 .knob-row',['sub']],['#pw-fm',['pw','fm']],['#lfo1 .knob-row',['l1Amt','l1Rate']],['#lfo2 .knob-row',['l2Amt','l2Rate']],['#amp .knob-row',['attack','decay','sustain','release']],['#filter-env .knob-row',['fAttack','fDecay','fSustain','fRelease']],['#dist-knobs',['drive','tone']],['#performance-knobs',['glide','velocity']],['#master-knob',['volume']]])for(const id of ids)makeKnob(id,$(parent));
const wavePaths=['M2 14 L12 2 L12 14 L23 2 L23 14','M2 14 L2 2 L12 2 L12 14 L23 14 L23 2','M1 8 C5 -2 9 -2 13 8 S21 18 25 8','M1 8 L3 3 L5 12 L7 6 L9 15 L11 4 L13 10 L15 1 L17 13 L19 7 L21 11 L24 4'];
for(const group of all('[data-choice]')){const id=group.dataset.choice,choices=specs[id].choices.split('|');choices.forEach((name,i)=>{const b=document.createElement('button');b.dataset.value=i;b.setAttribute('aria-label',specs[id].name+': '+name);b.title=name;
 if(group.classList.contains('wave-buttons'))b.innerHTML='<svg viewBox="0 0 26 17" aria-hidden="true"><path d="'+wavePaths[i]+'"/></svg>';else b.textContent=name;
 b.addEventListener('click',()=>discrete(id,i));group.append(b)})}
for(const toggle of all('[data-toggle]')){const id=toggle.dataset.toggle;if(toggle.tagName!=='BUTTON'){toggle.setAttribute('role','button');toggle.tabIndex=0;toggle.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle.click()}})}toggle.addEventListener('click',()=>discrete(id,state[id]>.5?0:1))}
for(const select of all('[data-select]')){const id=select.dataset.select;specs[id].choices.split('|').forEach((name,i)=>{const o=document.createElement('option');o.value=i;o.textContent=name;select.append(o)});select.addEventListener('change',()=>discrete(id,+select.value))}
for(const range of all('[data-range]')){const id=range.dataset.range;range.addEventListener('pointerdown',()=>{editing.add(id);gesture(id,'begin')});range.addEventListener('input',()=>{set(id,+range.value);hint(id)});const end=()=>{if(editing.delete(id))gesture(id,'end')};suspendGestures.add(end);range.addEventListener('pointerup',end);range.addEventListener('pointercancel',end);range.addEventListener('blur',end);range.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')&&!editing.has(id)){gesture(id,'begin');editing.add(id)}});range.addEventListener('keyup',end);range.addEventListener('dblclick',()=>discrete(id,specs[id].def))}
// The knob body (bezel, gradients, grip) never changes: render it once per accent colour and blit it.
const knobBodies=new Map();
function knobBody(){let body=knobBodies.get('body');if(body)return body;body=document.createElement('canvas');body.width=body.height=160;const c=body.getContext('2d');c.translate(80,78);
 let g=c.createRadialGradient(-12,-19,8,0,0,59);g.addColorStop(0,'#464144');g.addColorStop(.8,'#1f1d1e');g.addColorStop(.88,'#0b0a0b');g.addColorStop(1,'#544e51');c.fillStyle=g;c.shadowColor='#050405';c.shadowBlur=9;c.shadowOffsetY=6;c.beginPath();c.arc(0,0,59,0,Math.PI*2);c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
 g=c.createLinearGradient(-38,-45,35,43);g.addColorStop(0,'#cabdc3');g.addColorStop(.16,'#625c5f');g.addColorStop(.42,'#2d2a2c');g.addColorStop(.75,'#454043');g.addColorStop(.91,'#9a9095');g.addColorStop(1,'#2c292b');c.fillStyle=g;c.beginPath();c.arc(0,0,49,0,Math.PI*2);c.fill();c.strokeStyle='#d3c4cb77';c.lineWidth=1.5;c.stroke();
 c.strokeStyle='#080e1977';c.lineWidth=1;c.beginPath();for(let i=0;i<36;i++){const a=i/36*Math.PI*2;c.moveTo(Math.cos(a)*44,Math.sin(a)*44);c.lineTo(Math.cos(a)*47,Math.sin(a)*47)}c.stroke();
 g=c.createRadialGradient(-14,-18,1,1,3,44);g.addColorStop(0,'#6e666a');g.addColorStop(.4,'#504a4d');g.addColorStop(.92,'#2e2b2d');g.addColorStop(1,'#1e1c1d');c.fillStyle=g;c.beginPath();c.arc(0,0,39,0,Math.PI*2);c.fill();c.strokeStyle='#c0b3b955';c.lineWidth=1.5;c.stroke();
 knobBodies.set('body',body);return body}
function drawKnob(canvas,n){const c=canvas.ctx||(canvas.ctx=canvas.getContext('2d')),accent=canvas.accent||(canvas.accent=canvas.closest('.lfo')?'#ff8fa0':canvas.closest('.envelope')?'#ff5870':'#ff1f3a');c.clearRect(0,0,160,160);
 c.save();c.translate(80,78);c.lineWidth=1.5;for(const lit of [true,false]){c.strokeStyle=lit?'#ff6b7f':'#252a36';c.beginPath();for(let t=0;t<=20;t++){if((t/20<=n)!==lit)continue;const a=(-225+t*13.5)*Math.PI/180;c.moveTo(Math.cos(a)*70,Math.sin(a)*70);c.lineTo(Math.cos(a)*73,Math.sin(a)*73)}c.stroke()}
 c.beginPath();c.arc(0,0,63,-225*Math.PI/180,45*Math.PI/180);c.strokeStyle='#1b252b';c.lineWidth=4;c.stroke();
 if(n>.001){c.beginPath();c.arc(0,0,63,-225*Math.PI/180,(-225+n*270)*Math.PI/180);c.strokeStyle=accent;c.shadowColor=accent;c.shadowBlur=8;c.lineWidth=3.5;c.stroke();c.shadowBlur=0;}
 c.drawImage(knobBody(),-80,-78);
 c.rotate((-225+n*270)*Math.PI/180);c.strokeStyle='#0a111d';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(17,0);c.lineTo(38,0);c.stroke();c.strokeStyle=accent;c.shadowColor=accent;c.shadowBlur=4;c.lineWidth=2.5;c.beginPath();c.moveTo(18,0);c.lineTo(38,0);c.stroke();c.fillStyle='#f0f3e5';c.shadowBlur=7;c.beginPath();c.arc(45,0,2.2,0,Math.PI*2);c.fill();c.restore()}
function drawEnv(id,keys){const canvas=$(id),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);c.lineWidth=1;c.strokeStyle='#ff6b7f14';for(let x=0;x<w;x+=37){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}for(let y=0;y<h;y+=27){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
 const [a,d,s,r]=keys.map(k=>sv(k)),total=Math.sqrt(a)+Math.sqrt(d)+1.2+Math.sqrt(r),sx=(w-32)/total;
 const pts=[[12,h-20],[12+Math.sqrt(a)*sx,22],[12+(Math.sqrt(a)+Math.sqrt(d))*sx,22+(h-42)*(1-s)],[12+(Math.sqrt(a)+Math.sqrt(d)+1.2)*sx,22+(h-42)*(1-s)],[w-20,h-20]];
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.lineTo(w-20,h-20);c.closePath();const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ff1f3a40');g.addColorStop(1,'#ff1f3a00');c.fillStyle=g;c.fill();
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle='#ff4d63';c.shadowColor='#ff1f3a';c.shadowBlur=7;c.lineWidth=3;c.stroke();c.shadowBlur=0;pts.forEach(([x,y])=>{c.fillStyle='#ffffff';c.fillRect(x-3,y-3,6,6)})}
function drawResponse(){const canvas=$('#response'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);c.strokeStyle='#ff6b7f18';c.lineWidth=1;for(let x=0;x<w;x+=50){c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke()}const cut=Math.log2(sv('cut')/20)/Math.log2(1000),mode=state.filter,res=sv('res');c.beginPath();for(let x=0;x<w;x++){let f=x/w,v;const t=(f-cut)*14;if(mode===5)v=1/(1+Math.exp(-t));else if(mode===4)v=Math.exp(-t*t*.25);else if(mode===3)v=1-.9*Math.exp(-t*t);else v=1/(1+Math.exp(t*(mode===2?2:1)));v+=res*.2*Math.exp(-t*t*2);if(mode===1)v*=1-.8*Math.exp(-t*t*2);const y=h-12-v*(h-25);if(x===0)c.moveTo(x,y);else c.lineTo(x,y)}c.strokeStyle='#ff4d63';c.lineWidth=2;c.stroke()}
function wave(phase,shape,pw){if(shape===0)return 2*phase-1;if(shape===1)return phase<pw?1:-1;if(shape===2)return Math.sin(phase*Math.PI*2);return Math.sin(phase*131)*Math.cos(phase*371)}
function drawWave(){const canvas=$('#wave-view'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);c.strokeStyle='#ff6b7f44';c.lineWidth=1;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();c.strokeStyle='#ff4d63';c.lineWidth=2;const pwv=sv('pw'),mixv=sv('mix');c.beginPath();for(let x=0;x<w;x++){const p=(x/w*2)%1,pw=.5-pwv*.48,v=wave(p,state.wave1,pw)*(1-mixv)+wave(p,state.wave2,pw)*mixv,y=h/2-v*h*.35;x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
const screens={amp:['#amp-env',['attack','decay','sustain','release']],flt:['#filter-env-canvas',['fAttack','fDecay','fSustain','fRelease']]},screenOf={};
for(const [name,[,keys]] of Object.entries(screens))for(const k of keys)screenOf[k]=name;for(const k of ['cut','res','filter'])screenOf[k]='resp';for(const k of ['wave1','wave2','mix','pw'])screenOf[k]='wave';
const drawKnobs=new Set(),drawScreens=new Set(['amp','flt','resp','wave']);let frameQueued=false;
// What is drawn glides to the real value (preset changes, automation, wheel, double click) with a ~60 ms exponential
// ease, timed by the clock, so it looks the same at 60, 120 or 240 Hz. A dragged knob follows the pointer exactly.
const shown={},moving=new Set(),MOTION=!!window.Motion;let lastGlide=0;
function shownN(id){return shown[id]===undefined?norm(id):shown[id]}
function sv(id){const s=specs[id];if(!s||s.choices||!(id in shown))return state[id];const n=shown[id];return id==='cut'?s.min*Math.pow(s.max/s.min,n):s.min+(s.max-s.min)*Math.pow(clamp(n,0,1),1/s.skew)}
function retarget(id){const target=norm(id);if(!MOTION||Motion.reduced()||editing.has(id)||shown[id]===undefined||document.hidden){shown[id]=target;moving.delete(id);return}
 if(Math.abs(shown[id]-target)>1e-4){if(!moving.size){lastGlide=performance.now();Motion.add(glide)}moving.add(id)}else shown[id]=target}
function glide(now){const dt=Math.min(64,Math.max(0,now-lastGlide));lastGlide=now;const a=1-Math.exp(-dt/58);
 for(const id of moving){const target=norm(id);let n=shown[id]+(target-shown[id])*a;if(Math.abs(target-n)<.0015||editing.has(id))n=target;shown[id]=n;if(n===target)moving.delete(id);if(knobs.has(id))drawKnobs.add(id);if(screenOf[id])drawScreens.add(screenOf[id])}
 drawFrame();return moving.size>0}
function drawFrame(){frameQueued=false;for(const id of drawKnobs){const k=knobs.get(id);if(k)drawKnob(k.canvas,shownN(id))}drawKnobs.clear();
 for(const name of drawScreens){if(screens[name])drawEnv(...screens[name]);else if(name==='resp')drawResponse();else drawWave()}drawScreens.clear()}
function queueFrame(){if(!frameQueued){frameQueued=true;requestAnimationFrame(drawFrame)}}
function setText(el,t){if(el.textContent!==t)el.textContent=t}
let els=null;
function render(){els=els||{choice:all('[data-choice]'),toggle:all('[data-toggle]'),select:all('[data-select]'),range:all('[data-range]'),legato:$('[data-toggle=legato]'),presets:$('#presets')};
 for(const id of dirty){retarget(id);const k=knobs.get(id);if(k){drawKnobs.add(id);setText(k.output,text(id));k.range.value=norm(id);k.range.setAttribute('aria-valuetext',text(id))}if(screenOf[id])drawScreens.add(screenOf[id])}dirty.clear();queueFrame();
 for(const group of els.choice){for(const b of group.children){const on=+b.dataset.value===Math.round(state[group.dataset.choice]);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}}
 for(const b of els.toggle){b.classList.toggle('on',state[b.dataset.toggle]>.5);b.setAttribute('aria-pressed',String(state[b.dataset.toggle]>.5))}
 for(const s of els.select)if(document.activeElement!==s)s.value=Math.round(state[s.dataset.select]);
 els.legato.disabled=!state.mode;knobs.get('glide').el.classList.toggle('mono-inactive',!state.mode);
 {const t=state.mode?'Tiempo de portamento 0–500 ms. LEGATO: desliza solo notas solapadas.':'GLIDE requiere VOICE MODE: Mono. Usa notas normales del Piano Roll.';const r=knobs.get('glide').range;if(r.glideTitle!==t){r.glideTitle=t;r.title=t}}
 for(const r of els.range)if(!editing.has(r.dataset.range))r.value=state[r.dataset.range];
 for(const n of [1,2]){const active=!!state['l'+n+'Sync'];$('#lfo'+n+' .sync-division').classList.toggle('inactive',!active);$('[data-select=l'+n+'Div]').disabled=!active;knobs.get('l'+n+'Rate').el.style.opacity=active?.4:1}
 setText($('#mix-value'),Math.round((1-state.mix)*100)+' : '+Math.round(state.mix*100));els.presets.selectedIndex=state.patch>=0?state.patch:FACTORY_COUNT;els.presets.style.color=state.patch<0?'#e7b28a':'';
}
async function loadPreset(index){if(!Number.isInteger(index)||index<0||index>=FACTORY_COUNT)return;sheen();releaseKeys();localUntil.clear();if(hosted){const result=await call('preset',index);if(result)ingest(result)}else{for(const s of schema){state[s.id]=s.def;dirty.add(s.id)}state.patch=index;status('VISTA PREVIA · SIN MOTOR',true);render()}}
const userPatch=document.createElement('option');userPatch.textContent='USER · MODIFIED';userPatch.disabled=true;$('#presets').append(userPatch);
$('#presets').addEventListener('change',()=>loadPreset($('#presets').selectedIndex));$('#prev').addEventListener('click',()=>loadPreset((Math.max(0,state.patch)+FACTORY_COUNT-1)%FACTORY_COUNT));$('#next').addEventListener('click',()=>loadPreset((Math.max(0,state.patch)+1)%FACTORY_COUNT));$('#init').addEventListener('click',()=>loadPreset(0));
$('#save').addEventListener('click',()=>{if(hosted)call('file','save');else status('Guardar disponible en el plugin',true)});$('#load').addEventListener('click',()=>{if(hosted)call('file','load');else status('Cargar disponible en el plugin',true)});
$('#panic').addEventListener('click',()=>{releaseKeys();call('panic')});$('#help').addEventListener('click',()=>$('#help-dialog').showModal());$('#close-help').addEventListener('click',()=>$('#help-dialog').close());
// preset change: a light sheen sweeps across every panel (one CSS animation, transform only)
let sheenTimer=0;function sheen(){const root=$('#instrument');if(window.Motion&&Motion.reduced())return;root.classList.remove('kr-sheen');void root.offsetWidth;root.classList.add('kr-sheen');clearTimeout(sheenTimer);sheenTimer=setTimeout(()=>root.classList.remove('kr-sheen'),900)}
// entrance: header, toolbar, panels and keyboard rise into place one after another (called by the intro)
window.KRICKER_ENTER=()=>{if(window.Motion&&Motion.reduced())return;const parts=all('#instrument>header,#instrument>.toolbar,.rack>*,#instrument>.performance,#instrument>footer');
 parts.forEach((el,i)=>{el.style.setProperty('--kr-i',i);el.classList.add('kr-rise')});setTimeout(()=>parts.forEach(el=>{el.classList.remove('kr-rise');el.style.removeProperty('--kr-i')}),1400)};
const pressed=new Map(),keyElements=new Map();let pointerKey=null;
function keyNote(note,on){if(on){pressed.set(note,true);keyElements.get(note)?.classList.add('on')}else{pressed.delete(note);keyElements.get(note)?.classList.remove('on')}call('note',note,on)}
function releaseKeys(){for(const n of [...pressed.keys()])keyNote(n,false);pointerKey=null}
const whites=[0,2,4,5,7,9,11];for(let octave=0;octave<2;octave++)for(let wi=0;wi<7;wi++){const n=48+octave*12+whites[wi],b=document.createElement('button');b.className='key';b.dataset.note=n;b.setAttribute('aria-label','Nota MIDI '+n);if(wi===0)b.innerHTML='<span>C'+(3+octave)+'</span>';$('#keyboard').append(b);keyElements.set(n,b)}
for(let octave=0;octave<2;octave++)for(const [pitch,pos]of [[1,1],[3,2],[6,4],[8,5],[10,6]]){const n=49+octave*12+pitch-1,b=document.createElement('button');b.className='key black';b.dataset.note=n;b.style.left=((octave*7+pos)/14*100-2.35)+'%';b.setAttribute('aria-label','Nota MIDI '+n);$('#keyboard').append(b);keyElements.set(n,b)}
$('#keyboard').addEventListener('pointerdown',e=>{const key=e.target.closest('.key');if(!key)return;e.preventDefault();$('#keyboard').setPointerCapture(e.pointerId);pointerKey=+key.dataset.note;keyNote(pointerKey,true)});
$('#keyboard').addEventListener('pointermove',e=>{if(pointerKey===null)return;const k=document.elementFromPoint(e.clientX,e.clientY)?.closest('.key');if(k&&+k.dataset.note!==pointerKey){keyNote(pointerKey,false);pointerKey=+k.dataset.note;keyNote(pointerKey,true)}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('#keyboard').addEventListener(event,()=>{if(pointerKey!==null){keyNote(pointerKey,false);pointerKey=null}});
for(const [n,b]of keyElements){b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();keyNote(n,true)}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();keyNote(n,false)}});b.addEventListener('blur',()=>{if(pressed.has(n))keyNote(n,false)})}
window.addEventListener('blur',releaseKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseKeys()});
const ui={meter:$('#meter'),fillL:$('#meter-fill'),fillR:$('#meter-fill-r'),midi:$('#midi-led'),audio:$('#audio-led'),stereo:$('.stereo-meter'),osc1:$('#osc1'),osc2:$('#osc2'),osc3:$('#osc3'),amp:$('#amp'),fenv:$('#filter-env'),dist:$('.distortion'),scope:$('#scope').getContext('2d')};
const meterLevel=[0,0],meterGoal=[0,0];let meterLast=0,meterRunning=false;
function meterPaint(i,v){const el=i?ui.fillR:ui.fillL,t='scaleX('+v.toFixed(3)+')';if(el.meterT!==t){el.meterT=t;el.style.transform=t}}
function meterTarget(i,peak){meterGoal[i]=clamp((20*Math.log10(Math.max(peak,1e-8))+60)/60,0,1);
 if(!MOTION||Motion.reduced()){meterLevel[i]=meterGoal[i];meterPaint(i,meterGoal[i]);return}
 if(!meterRunning&&meterGoal[i]!==meterLevel[i]){meterRunning=true;meterLast=performance.now();Motion.add(meterTick)}}
function meterTick(now){const dt=Math.min(64,Math.max(0,now-meterLast));meterLast=now;let busy=false;
 for(const i of [0,1]){const g=meterGoal[i],l=meterLevel[i],a=1-Math.exp(-dt/(g>l?10:150));let v=l+(g-l)*a;if(Math.abs(g-v)<.002)v=g;else busy=true;meterLevel[i]=v;meterPaint(i,v)}
 if(!busy||!uiVisible||document.hidden){meterRunning=false;return false}return true}
// Keys light up with every note that is sounding (piano roll, MIDI controller, typing keyboard or a click). Notes outside
// C3-B4 light their key one or more octaves away, dimmer, so a melody stays readable whatever octave it is in.
let heldKey='';function showHeld(notes){const key=notes.join(',');if(key===heldKey)return;heldKey=key;const exact=new Set(),ghost=new Set();
 for(const n of notes){if(keyElements.has(n))exact.add(n);else{const f=48+(((n-48)%24)+24)%24;if(keyElements.has(f))ghost.add(f)}}
 for(const [n,b] of keyElements){b.classList.toggle('midi',exact.has(n));b.classList.toggle('ghost',!exact.has(n)&&ghost.has(n))}}
function ingest(result){const previousPatch=state.patch;let changed=false;for(const s of schema){if(editing.has(s.id)||(localUntil.get(s.id)||0)>performance.now())continue;const v=result[s.id];if(Number.isFinite(v)&&v!==state[s.id]){state[s.id]=v;dirty.add(s.id);changed=true}}
 for(const key of ['peak','peakL','peakR','midiActivity','tempo','voices','patch','scope'])if(result[key]!==undefined)state[key]=result[key];if(Array.isArray(result.notes))showHeld(result.notes);if(changed||state.patch!==previousPatch)render();
 if(result.editorSizing){maximumScale=result.editorSizing.maximum;const scale=result.editorSizing.scale;for(const o of $('#ui-size').options)o.disabled=+o.value>maximumScale+.002;if(document.activeElement!==$('#ui-size')){const sel=$('#ui-size'),nearest=[...sel.options].find(o=>o.id!=='ui-size-free'&&+o.value>0&&Math.abs(+o.value-scale)<.005);let free=$('#ui-size-free');if(nearest){if(free)free.remove();sel.value=nearest.value}else{if(!free){free=document.createElement('option');free.id='ui-size-free';sel.append(free)}free.value=String(scale);free.textContent=Math.round(scale*100)+'%';sel.value=free.value}}}
 status('ENGINE ONLINE · '+state.voices+'/16 · '+state.tempo.toFixed(1)+' BPM');const db=20*Math.log10(Math.max(state.peak,1e-8));setText(ui.meter,db<-70?'−∞ dB':db.toFixed(1)+' dB');
 meterTarget(0,state.peakL);meterTarget(1,state.peakR);
 if(state.midiActivity!==lastMidi){lastMidi=state.midiActivity;midiUntil=performance.now()+200}ui.midi.classList.toggle('lit',performance.now()<midiUntil);ui.audio.classList.toggle('lit',state.peak>.0001);ui.stereo.classList.toggle('clipping',state.peak>=.99);
 ui.osc1.classList.toggle('signal-active',state.mix<.999||state.fm>.001||state.ring>.5);ui.osc2.classList.toggle('signal-active',state.mix>.001||state.ring>.5);ui.osc3.classList.toggle('signal-active',state.sub>.001);
 ui.amp.classList.toggle('signal-active',state.voices>0);ui.fenv.classList.toggle('signal-active',state.voices>0);ui.dist.classList.toggle('signal-active',state.dist>.5);
 const c=ui.scope,scope=state.scope||[],n=scope.length;c.clearRect(0,0,420,160);if(n>1){c.strokeStyle='#ff6b7f';c.lineWidth=2;c.beginPath();for(let i=0;i<n;i++){const x=i/(n-1)*420,y=80-scope[i]*220;i?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
}
let pollingToken=null,pollSequence=0,uiVisible=true,pollTimer=null,awaitingFrame=true;async function poll(){if(!hosted||pollingToken!==null||!uiVisible||document.hidden)return;const token=++pollSequence;pollingToken=token;try{const result=await call('snapshot');if(token===pollingToken&&uiVisible&&result){ingest(result);if(awaitingFrame&&uiVisible){awaitingFrame=false;requestAnimationFrame(()=>{if(uiVisible)call('uiFrame',state.cut)})}}}finally{if(pollingToken===token)pollingToken=null}}
$('#ui-size').addEventListener('change',async()=>{if(hosted){const result=await call('resize',+$('#ui-size').value);if(result)maximumScale=result.maximum}else{const n=+$('#ui-size').value;$('#hint').textContent=n?('Tamaño elegido: '+Math.round(n*100)+'% · Se aplica en el plugin'):('FIT · Se aplica en el plugin')}});
function resize(){const s=Math.min(window.innerWidth/1180,window.innerHeight/820);$('#instrument').style.transform='scale('+s+')';$('#instrument').style.left=((window.innerWidth-1180*s)/2)+'px';$('#instrument').style.top=((window.innerHeight-820*s)/2)+'px'}
// Corner grip: drag to resize the plugin window freely (keeps the 1180:820 shape). The native corner sits under the
// WebView, so the page draws its own. One resize request in flight at a time, always the latest size.
if(hosted){const grip=document.createElement('div');grip.id='kr-grip';grip.title='Arrastra para cambiar el tamaño · Doble clic: 100%';grip.setAttribute('aria-hidden','true');document.body.append(grip);
 let drag=null,busy=false,want=0;
 const send=async()=>{if(busy||!want)return;busy=true;const s=want;want=0;try{const r=await call('resize',s);if(r)maximumScale=r.maximum}finally{busy=false;if(want)send()}};
 grip.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();grip.setPointerCapture(e.pointerId);drag={x:e.screenX,y:e.screenY,w:innerWidth,h:innerHeight};grip.classList.add('on')});
 grip.addEventListener('pointermove',e=>{if(!drag)return;const s=Math.max((drag.w+e.screenX-drag.x)/1180,(drag.h+e.screenY-drag.y)/820);want=Math.round(clamp(s,.7,maximumScale)*1000)/1000;send()});
 const end=()=>{if(!drag)return;drag=null;grip.classList.remove('on')};grip.addEventListener('pointerup',end);grip.addEventListener('pointercancel',end);grip.addEventListener('lostpointercapture',end);
 grip.addEventListener('dblclick',()=>{want=1;send()})}
window.STING_VISIBILITY=visible=>{uiVisible=visible;if(visible)awaitingFrame=true;if(pollTimer){clearInterval(pollTimer);pollTimer=null}if(!visible){releaseKeys();showHeld([]);for(const finish of suspendGestures)finish();editing.clear();localUntil.clear();pollingToken=null;for(const [id,task] of pending){clearTimeout(task.timer);pending.delete(id);task.resolve(null)}return}if(hosted){poll();pollTimer=setInterval(poll,16)}};
document.addEventListener('visibilitychange',()=>window.STING_VISIBILITY(!document.hidden));
window.addEventListener('resize',resize);resize();render();if(hosted){window.STING_VISIBILITY(!document.hidden);call('uiReady',Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))}else status('VISTA PREVIA · SIN MOTOR',true);
window.STING_TEST={state,schema,loadPreset,discrete,render,native,hosted};
