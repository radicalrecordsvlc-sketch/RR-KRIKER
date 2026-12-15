'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Small, self-contained adapter for JUCE native function messages.
if(window.__JUCE__?.postMessage&&!window.__JUCE__.backend){const listeners=new Map();window.__JUCE__.backend={addEventListener(e,fn){if(!listeners.has(e))listeners.set(e,[]);listeners.get(e).push(fn)},emitEvent(event,payload){window.__JUCE__.postMessage(JSON.stringify({eventId:event,payload}))},emitByBackend(e,payload){for(const fn of listeners.get(e)||[])fn(JSON.parse(payload))}}}
const hosted=!!window.__JUCE__?.backend,pending=new Map();let sequence=0;
if(hosted)window.__JUCE__.backend.addEventListener('__juce__complete',({promiseId,result})=>{const task=pending.get(promiseId);if(task){clearTimeout(task.timer);task.resolve(result);pending.delete(promiseId)}});
function native(name,...params){if(!hosted)return Promise.resolve(null);return new Promise((resolve,reject)=>{const id=sequence++,timer=setTimeout(()=>{pending.delete(id);reject(Error('Sin respuesta del motor'))},5000);pending.set(id,{resolve,reject,timer});window.__JUCE__.backend.emitEvent('__juce__invoke',{name,params,resultId:id})})}
function call(...args){return native(...args).catch(e=>{status(e.message,true);return null})}
const schema=window.STING_SCHEMA,specs=Object.fromEntries(schema.map(s=>[s.id,s])),state=Object.fromEntries(schema.map(s=>[s.id,s.def]));
Object.assign(state,{tempo:140,voices:0,peak:0,peakL:0,peakR:0,midiActivity:0,patch:0,scope:[]});
let lastMidi=0,midiUntil=0,maximumScale=1.5;
const knobs=new Map(),editing=new Set(),dirty=new Set(schema.map(s=>s.id)),localUntil=new Map();
const labels={cut:'CUT',res:'RES',env:'ENV',coarse1:'CRS',coarse2:'CRS',fine1:'FINE',fine2:'FINE',sub:'AMT',pw:'PW',fm:'FM',l1Amt:'AMT',l1Rate:'SPD',l2Amt:'AMT',l2Rate:'SPD',attack:'ATT',decay:'DEC',sustain:'SUS',release:'REL',fAttack:'ATT',fDecay:'DEC',fSustain:'SUS',fRelease:'REL',drive:'DRV',tone:'TONE',volume:'MASTER',glide:'GLIDE',velocity:'VEL'};
const linked={attack:'fAttack',decay:'fDecay',sustain:'fSustain',release:'fRelease',fAttack:'attack',fDecay:'decay',fSustain:'sustain',fRelease:'release',ampHold:'filterHold',filterHold:'ampHold',ampCurve:'filterCurve',filterCurve:'ampCurve'};
function norm(id,value=state[id]){const s=specs[id];return Math.pow(clamp((value-s.min)/(s.max-s.min),0,1),s.skew)}
function value(id,n){const s=specs[id],v=s.min+(s.max-s.min)*Math.pow(clamp(n,0,1),1/s.skew);return clamp(Math.round(v/s.step)*s.step,s.min,s.max)}
function text(id,v=state[id]){const s=specs[id];if(s.choices)return s.choices.split('|')[Math.round(v)];if(s.unit==='Hz')return v>=1000?(v/1000).toFixed(2)+' kHz':v.toFixed(v<10?2:0)+' Hz';if(s.unit==='ms')return v.toFixed(1)+' ms';if(s.unit==='s')return v<1?(v*1000).toFixed(v<.01?1:0)+' ms':v.toFixed(2)+' s';if(s.unit==='ct')return (v>0?'+':'')+v.toFixed(1)+' ct';if(s.unit==='st')return (v>0?'+':'')+v.toFixed(Math.abs(v-Math.round(v))>.0005?2:0)+' st';if(s.unit==='dB')return v.toFixed(1)+' dB';if(s.unit==='note'){const n=Math.round(v);return ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][n%12]+(Math.floor(n/12)-1)}if(s.unit==='oct')return v.toFixed(2)+' oct';return Math.round(v*100)+'%'}
function status(msg,bad=false){$('#connection').textContent=msg;$('#connection').classList.toggle('preview-warning',bad)}
function hint(id){const exact=window.exactFxControl?.(id);if(exact){$('#hint').textContent=exact.label+' · '+exact.text;return}$('#hint').textContent=id==='glide'?('GLIDE · '+text(id)+(state.mode?' · '+(state.legato?'Solo notas solapadas':'Portamento entre notas'):' · Activa MONO para deslizar notas')):specs[id].name+' · '+text(id)}
function gesture(id,action,link=true){call('parameter',id,action);if(link&&state.link&&linked[id])call('parameter',linked[id],action)}
let renderHold=0;
function batchParameters(fn){
 ++renderHold;
 try{return fn();}finally{if(--renderHold===0)render();}
}
function set(id,v,link=true){const s=specs[id];if(!s||!Number.isFinite(v))return;v=clamp(Math.round(v/s.step)*s.step,s.min,s.max);state[id]=v;state.patch=-1;dirty.add(id);localUntil.set(id,performance.now()+240);call('parameter',id,v);if(link&&state.link&&linked[id])set(linked[id],v,false);if(renderHold===0)render()}
function discrete(id,v){gesture(id,'begin');set(id,v);gesture(id,'end')}
function makeKnob(id,parent){const s=specs[id],el=document.createElement('div');el.className='knob';el.dataset.knob=id;
 const canvas=document.createElement('canvas');canvas.width=160;canvas.height=160;const range=document.createElement('input');range.className='knob-input';range.type='range';range.min='0';range.max='1';range.step='.00001';range.value=norm(id);range.setAttribute('aria-label',s.name);range.title=s.name+' · Doble clic: INIT · Clic derecho: escribir valor';
 const label=document.createElement('span');label.className='knob-label';label.textContent=labels[id]||id;const output=document.createElement('output');el.append(canvas,range,label,output);parent.append(el);knobs.set(id,{el,canvas,range,output});
 let drag=null;
 range.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();range.focus();range.setPointerCapture(e.pointerId);drag={y:e.clientY,n:norm(id),pointer:e.pointerId};editing.add(id);gesture(id,'begin');hint(id)});
 range.addEventListener('pointermove',e=>{if(!drag)return;const scale=window.innerWidth/1360;drag.n=clamp(drag.n+(drag.y-e.clientY)/(220*scale)*(e.shiftKey?.15:1),0,1);drag.y=e.clientY;set(id,value(id,drag.n));hint(id)});
 const finish=e=>{if(!drag)return;drag=null;editing.delete(id);gesture(id,'end');if(range.hasPointerCapture(e.pointerId))range.releasePointerCapture(e.pointerId)};
 range.addEventListener('pointerup',finish);range.addEventListener('pointercancel',finish);range.addEventListener('lostpointercapture',e=>{if(drag)finish(e)});
 range.addEventListener('dblclick',e=>{e.preventDefault();discrete(id,window.exactFxControl?.(id)?.default??s.def);hint(id)});
 range.addEventListener('input',()=>{if(!drag)discrete(id,value(id,+range.value));hint(id)});
 range.addEventListener('wheel',e=>{e.preventDefault();discrete(id,value(id,norm(id)+(e.deltaY<0?1:-1)*(e.shiftKey?.001:.01)));hint(id)},{passive:false});
 range.addEventListener('keydown',event=>{
  if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Enter'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  if(event.key==='Enter'){openValue();return;}
  const exact=window.exactFxControl?.(id),choiceCount=exact?.choiceCount||s.choices?.split('|').length||0;
  const step=choiceCount>1?1/(choiceCount-1):event.shiftKey?.002:.02;
  discrete(id,value(id,norm(id)+(['ArrowUp','ArrowRight'].includes(event.key)?step:-step)));hint(id);
 });
 function openValue(){
  if(range.disabled||el.querySelector('.value-entry'))return;
  const exact=window.exactFxControl?.(id),entry=document.createElement('input');
  entry.type=exact?'text':'number';entry.className='value-entry';entry.value=exact?.text??state[id];
  if(!exact){entry.min=s.min;entry.max=s.max;entry.step=s.step;}
  entry.setAttribute('aria-label','Valor '+(exact?.label||s.name));el.append(entry);entry.focus();entry.select();
  let cancelled=false;
  const read=()=>exact?exact.parse(entry.value):(entry.value.trim()===''?null:Number(entry.value));
  entry.addEventListener('keydown',event=>{
   event.stopPropagation();
   if(event.key==='Escape'){cancelled=true;entry.blur();range.focus();}
   if(event.key==='Enter'){
    const parsed=read();if(parsed===null||!Number.isFinite(parsed)){entry.setAttribute('aria-invalid','true');return;}
    entry.blur();range.focus();
   }
  });
  entry.addEventListener('blur',()=>{
   const parsed=read();if(!cancelled&&parsed!==null&&Number.isFinite(parsed))discrete(id,parsed);
   entry.remove();
  },{once:true});
 }
 output.title='Editar valor';output.addEventListener('click',openValue);
 range.addEventListener('contextmenu',event=>{event.preventDefault();openValue()});
 el.addEventListener('mouseenter',()=>hint(id));window.bindRandomKnob?.(id,el);
}
for(const [parent,ids]of [['#filter-knobs',['cut','res','env']],['#osc1 .knob-row',['coarse1','fine1']],['#osc2 .knob-row',['coarse2','fine2']],['#osc3 .knob-row',['sub']],['#pw-fm',['pw','fm']],['#lfo1 .knob-row',['l1Amt','l1Rate']],['#lfo2 .knob-row',['l2Amt','l2Rate']],['#amp .knob-row',['attack','decay','sustain','release']],['#filter-env .knob-row',['fAttack','fDecay','fSustain','fRelease']],['#dist-knobs',['drive','tone']],['#performance-knobs',['glide','velocity']],['#master-knob',['volume']]])for(const id of ids)makeKnob(id,$(parent));
const wavePaths=['M2 14 L12 2 L12 14 L23 2 L23 14','M2 14 L2 2 L12 2 L12 14 L23 14 L23 2','M1 8 C5 -2 9 -2 13 8 S21 18 25 8','M1 8 L3 3 L5 12 L7 6 L9 15 L11 4 L13 10 L15 1 L17 13 L19 7 L21 11 L24 4'];
for(const group of all('[data-choice]')){const id=group.dataset.choice,choices=specs[id].choices.split('|');choices.forEach((name,i)=>{const b=document.createElement('button');b.dataset.value=i;b.setAttribute('aria-label',specs[id].name+': '+name);b.title=name;
 if(group.classList.contains('wave-buttons'))b.innerHTML='<svg viewBox="0 0 26 17" aria-hidden="true"><path d="'+wavePaths[i]+'"/></svg>';else b.textContent=name;
 b.addEventListener('click',()=>discrete(id,i));group.append(b)})}
for(const toggle of all('[data-toggle]')){const id=toggle.dataset.toggle;if(toggle.tagName!=='BUTTON'){toggle.setAttribute('role','button');toggle.tabIndex=0;toggle.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();toggle.click()}})}toggle.addEventListener('click',()=>discrete(id,state[id]>.5?0:1))}
for(const select of all('[data-select]')){const id=select.dataset.select;specs[id].choices.split('|').forEach((name,i)=>{const o=document.createElement('option');o.value=i;o.textContent=name;select.append(o)});select.addEventListener('change',()=>discrete(id,+select.value))}
for(const range of all('[data-range]')){const id=range.dataset.range;range.addEventListener('pointerdown',()=>{editing.add(id);gesture(id,'begin')});range.addEventListener('input',()=>{set(id,+range.value);hint(id)});const end=()=>{if(editing.delete(id))gesture(id,'end')};range.addEventListener('pointerup',end);range.addEventListener('pointercancel',end);range.addEventListener('blur',end);range.addEventListener('keydown',e=>{if(e.key.startsWith('Arrow')&&!editing.has(id)){gesture(id,'begin');editing.add(id)}});range.addEventListener('keyup',end);range.addEventListener('dblclick',()=>discrete(id,specs[id].def))}
function drawKnob(canvas,n){const c=canvas.getContext('2d'),size=160,x=80,y=78,isFx=!!canvas.closest('.fx-pro'),accent=canvas.closest('.fx-pro')?.style.getPropertyValue('--fx-accent')||(canvas.closest('.lfo')?'#61e6d1':canvas.closest('.envelope')?'#f189bc':'#ffaf62');const up=+canvas.dataset.modUp||0,down=+canvas.dataset.modDown||0;const modColor=canvas.dataset.modColor||'#6aa2b8',live=canvas.dataset.modLive;const key=[accent,n,up,down,modColor,live].join(':');if(canvas.dataset.knobPaint===key)return;canvas.dataset.knobPaint=key;c.clearRect(0,0,size,size);
 c.save();c.translate(x,y);for(let t=0;t<=20;t++){const a=(-225+t*13.5)*Math.PI/180;c.strokeStyle=t/20<=n?'#adb7aa':'#252a36';c.lineWidth=1.5;c.beginPath();c.moveTo(Math.cos(a)*70,Math.sin(a)*70);c.lineTo(Math.cos(a)*73,Math.sin(a)*73);c.stroke()}
 c.beginPath();c.arc(0,0,63,-225*Math.PI/180,45*Math.PI/180);c.strokeStyle='#1b252b';c.lineWidth=4;c.stroke();
 if(n>.001){c.beginPath();c.arc(0,0,63,-225*Math.PI/180,(-225+n*270)*Math.PI/180);c.strokeStyle=accent;c.shadowColor=accent;c.shadowBlur=6;c.lineWidth=5;c.stroke();c.shadowBlur=0;}
 let g=c.createRadialGradient(-12,-19,8,0,0,59);g.addColorStop(0,'#556c83');g.addColorStop(.8,'#131b2b');g.addColorStop(.88,'#070a12');g.addColorStop(1,'#48505d');c.fillStyle=g;c.shadowColor='#00050c';c.shadowBlur=9;c.shadowOffsetY=6;c.beginPath();c.arc(0,0,59,0,Math.PI*2);c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
 g=c.createLinearGradient(-38,-45,35,43);g.addColorStop(0,'#b9c3cf');g.addColorStop(.16,isFx?'#648397':'#9d876f');g.addColorStop(.42,'#202a3a');g.addColorStop(.75,isFx?'#34566e':'#56443b');g.addColorStop(.91,isFx?'#9ab9d1':'#a79884');g.addColorStop(1,'#202a39');c.fillStyle=g;c.beginPath();c.arc(0,0,49,0,Math.PI*2);c.fill();c.strokeStyle='#c2ccd577';c.lineWidth=1.5;c.stroke();
 for(let i=0;i<36;i++){const a=i/36*Math.PI*2;c.strokeStyle='#080e1977';c.lineWidth=1;c.beginPath();c.moveTo(Math.cos(a)*44,Math.sin(a)*44);c.lineTo(Math.cos(a)*47,Math.sin(a)*47);c.stroke()}
 g=c.createRadialGradient(-14,-18,1,1,3,44);g.addColorStop(0,'#5b687b');g.addColorStop(.4,isFx?'#294761':'#464551');g.addColorStop(.92,'#212b3c');g.addColorStop(1,'#121b2c');c.fillStyle=g;c.beginPath();c.arc(0,0,39,0,Math.PI*2);c.fill();c.strokeStyle='#a8b8cd55';c.lineWidth=1.5;c.stroke();
 c.strokeStyle=accent+'40';c.lineWidth=1;c.beginPath();c.arc(0,0,33,Math.PI*.14,Math.PI*.85);c.stroke();
 if(up||down){
  const angle=value=>(-225+clamp(value,0,1)*270)*Math.PI/180;
  c.beginPath();c.arc(0,0,72,angle(n-down),angle(n+up));c.strokeStyle=modColor+'a0';c.lineWidth=2.5;c.stroke();
  if(live!==undefined){const t=angle(+live);c.beginPath();c.arc(Math.cos(t)*72,Math.sin(t)*72,3.8,0,2*Math.PI);c.fillStyle=modColor;c.fill();}
 }
 c.rotate((-225+n*270)*Math.PI/180);c.strokeStyle='#0a111d';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(17,0);c.lineTo(38,0);c.stroke();c.strokeStyle=accent;c.shadowColor=accent;c.shadowBlur=4;c.lineWidth=2.5;c.beginPath();c.moveTo(18,0);c.lineTo(38,0);c.stroke();c.fillStyle='#f0f3e5';c.shadowBlur=7;c.beginPath();c.arc(45,0,2.2,0,Math.PI*2);c.fill();c.restore()}
function envelopeGeometry(id,keys){
 const canvas=$(id),w=canvas.width,h=canvas.height;
 const [attack,decay,sustain,release]=keys.map(key=>state[key]);
 const filter=id!=='#amp-env',holdKey=filter?'filterHold':'ampHold',curveKey=filter?'filterCurve':'ampCurve';
 const hold=state[holdKey],curve=state[curveKey];
 const times=[attack,hold,decay,1.44,release].map(Math.sqrt);
 const scale=(w-32)/times.reduce((a,b)=>a+b,0);
 const levels=[0,1,1,sustain,sustain,0];
 let x=12;
 const points=levels.map((level,i)=>{
  if(i)x+=times[i-1]*scale;
  return {x,y:h-20-level*(h-42)};
 });
 return {canvas,w,h,points,scale,holdKey,curve,hold};
}
function drawEnv(id,keys){
 const {canvas,w,h,points,curve,hold}=envelopeGeometry(id,keys);
 const key=JSON.stringify([points,curve,hold]);
 if(canvas.dataset.profile===key)return;
 canvas.dataset.profile=key;
 const c=canvas.getContext('2d'),accent=id==='#amp-env'?'#9aeccf':'#eec78f';
 const glass=c.createLinearGradient(0,0,0,h);
 glass.addColorStop(0,'#1c3442');glass.addColorStop(.24,'#0e202e');glass.addColorStop(1,'#09131d');
 c.fillStyle=glass;c.fillRect(0,0,w,h);
 c.lineWidth=1;c.strokeStyle='#8cbed728';
 for(let i=1;i<12;i++){
  const x=i*w/12;c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();
 }
 for(let i=1;i<6;i++){
  const y=i*h/6;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();
 }
 const trace=offset=>{
  c.moveTo(points[0].x,points[0].y+offset);
  for(let n=1;n<points.length;++n){
   const a=points[n-1],b=points[n];
   for(let i=1;i<=16;++i){
    const t=i/16,warp=n===1?t+curve*t*(1-t):t-curve*t*(1-t);
    c.lineTo(a.x+t*(b.x-a.x),a.y+warp*(b.y-a.y)+offset);
   }
  }
 };
 c.beginPath();trace(0);c.lineTo(w-20,h);c.lineTo(12,h);c.closePath();
 const prism=c.createLinearGradient(0,0,0,h);
 prism.addColorStop(0,accent+'79');prism.addColorStop(.60,accent+'32');prism.addColorStop(1,accent+'09');
 c.fillStyle=prism;c.fill();
 c.beginPath();trace(6);c.strokeStyle=accent+'40';c.lineWidth=5;c.stroke();
 c.beginPath();trace(0);c.strokeStyle=accent;c.shadowColor=accent;c.shadowBlur=6;c.lineWidth=3;c.stroke();c.shadowBlur=0;
 for(const [i,point] of points.entries()){
  if(i===2&&!hold)continue;
  c.beginPath();c.arc(point.x,point.y,5.5,0,Math.PI*2);c.fillStyle='#111f2a';c.fill();c.strokeStyle=accent;c.lineWidth=2;c.stroke();
 }
}
function filterMagnitude(hz,cutoff,resonance,mode,stage){
 const r=Math.tan(Math.PI*hz/48000)/Math.tan(Math.PI*cutoff/48000),r2=r*r;
 const re=1-r2,im=(2-1.94*resonance)*r,den=re*re+im*im;
 const shape=mode===3?[re,0]:mode===4?[0,im]:mode===5?[-r2,0]:[1,0];
 const next=mode===1?[re,0]:shape;
 const rr=(next[0]*re+next[1]*im)/den,ri=(next[1]*re-next[0]*im)/den;
 return Math.hypot(...shape)/Math.sqrt(den)*Math.hypot(1-stage+rr*stage,ri*stage);
}
function drawFilterCurve(canvas,cut,res,mode,stage,color){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const key=[cut,res,mode,stage,color].join(':');if(canvas.dataset.response===key)return;canvas.dataset.response=key;
 const bevel=c.createLinearGradient(0,0,0,h);
 bevel.addColorStop(0,'#1b303c');bevel.addColorStop(1,'#0a141e');c.fillStyle=bevel;c.fillRect(0,0,w,h);c.lineWidth=1;
 const xAt=hz=>w*Math.log(hz/20)/Math.log(1000);
 const yAt=db=>h-12-clamp((db+42)/54,0,1)*(h-20);
 c.strokeStyle='#7fa5b739';c.fillStyle='#a1c0c6';c.font='11px Consolas';
 for(const [hz,label] of [[50,'50'],[100,'100'],[500,'500'],[1000,'1k'],[5000,'5k'],[10000,'10k']]){
  const x=xAt(hz);c.beginPath();c.moveTo(x,0);c.lineTo(x,h-12);c.stroke();c.fillText(label,x+3,h-2);
 }
 for(const db of [0,-12,-24]){c.beginPath();c.moveTo(0,yAt(db));c.lineTo(w,yAt(db));c.stroke();}
 const curve=[];
 for(let x=0;x<=w;++x){
  const hz=20*1000**(x/w),mag=filterMagnitude(hz,cut,res,mode,stage);
  curve.push(yAt(20*Math.log10(Math.max(.0001,mag))));
 }
 c.beginPath();c.moveTo(0,h-12);curve.forEach((y,x)=>c.lineTo(x,y));c.lineTo(w,h-12);c.closePath();
 const tint=c.createLinearGradient(0,0,0,h);tint.addColorStop(0,color+'70');tint.addColorStop(1,color+'16');
 c.fillStyle=tint;c.fill();
 c.beginPath();curve.forEach((y,x)=>x?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=2;
 c.shadowBlur=6;c.shadowColor=color;c.stroke();c.shadowBlur=0;
 const x=clamp(xAt(cut),5,w-5),y=clamp(h*(1-res),5,h-13);
 c.beginPath();c.arc(x,y,4.5,0,Math.PI*2);c.fillStyle='#ddf7ff';c.fill();
}
function drawResponse(){
 const mode=state.filter,stage=state.filter1Studio?state.filter1Slope:mode===0?0:1;
 drawFilterCurve($('#response'),state.cut,state.res,mode,stage,'#a1e9c7');
}
function wave(phase,shape,pw){if(shape===0)return 2*phase-1;if(shape===1)return phase<pw?1:-1;if(shape===2)return Math.sin(phase*Math.PI*2);return Math.sin(phase*131)*Math.cos(phase*371)}
function drawWave(){const canvas=$('#wave-view'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;c.clearRect(0,0,w,h);c.strokeStyle='#577b5a';c.lineWidth=1;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();c.strokeStyle='#b7d195';c.lineWidth=2;c.beginPath();for(let x=0;x<w;x++){const p=(x/w*2)%1,pw=.5-state.pw*.48,v=wave(p,state.wave1,pw)*(1-state.mix)+wave(p,state.wave2,pw)*state.mix,y=h/2-v*h*.35;x?c.lineTo(x,y):c.moveTo(x,y)}c.stroke()}
function render(){for(const id of dirty){for(const el of all('[data-knob="'+id+'"]')){drawKnob(el.querySelector('canvas'),norm(id));el.querySelector('output').textContent=text(id);const range=el.querySelector('.knob-input');range.value=norm(id);range.setAttribute('aria-valuetext',text(id))}}dirty.clear();
 for(const group of all('[data-choice]')){for(const b of group.children){const on=+b.dataset.value===Math.round(state[group.dataset.choice]);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))}}
 for(const b of all('[data-toggle]')){b.classList.toggle('on',state[b.dataset.toggle]>.5);b.setAttribute('aria-pressed',String(state[b.dataset.toggle]>.5))}
 for(const r of all('[data-range]'))if(document.activeElement!==r)r.value=state[r.dataset.range];
 for(const s of all('[data-select]'))if(!s.dataset.combinedDest&&document.activeElement!==s)s.value=Math.round(state[s.dataset.select]);
 $('[data-toggle=legato]').disabled=!state.mode;knobs.get('glide').el.classList.toggle('mono-inactive',!state.mode);
 knobs.get('glide').range.title=state.mode?'Tiempo de portamento 0–500 ms. LEGATO: desliza solo notas solapadas.':'GLIDE requiere VOICE MODE: Mono. Usa notas normales del Piano Roll.';
 for(const r of all('[data-range]'))if(!editing.has(r.dataset.range))r.value=state[r.dataset.range];
 for(const n of [1,2]){const active=!!state['l'+n+'Sync'];$('#lfo'+n+' .sync-division').classList.toggle('inactive',!active);$('[data-select=l'+n+'Div]').disabled=!active;knobs.get('l'+n+'Rate').el.style.opacity=active?.4:1}
 $('#mix-value').textContent=Math.round((1-state.mix)*100)+' : '+Math.round(state.mix*100);$('#presets').selectedIndex=state.patch>=0?state.patch:16;$('#presets').style.color=state.patch<0?'#e7b28a':'';
 drawEnv('#amp-env',['attack','decay','sustain','release']);drawEnv('#filter-env-canvas',['fAttack','fDecay','fSustain','fRelease']);drawResponse();drawWave();window.renderV2?.();
}
async function loadPreset(index){if(index<0||index>15)return;window.resetRandomUI?.();releaseKeys();localUntil.clear();if(hosted){const result=await call('preset',index);if(result)ingest(result)}else{for(const s of schema){state[s.id]=s.def;dirty.add(s.id)}state.patch=index;status('VISTA PREVIA · SIN MOTOR',true);render()}}
const userPatch=document.createElement('option');userPatch.textContent='USER · MODIFIED';userPatch.disabled=true;$('#presets').append(userPatch);
$('#presets').addEventListener('change',()=>loadPreset($('#presets').selectedIndex));$('#prev').addEventListener('click',()=>loadPreset((Math.max(0,state.patch)+15)%16));$('#next').addEventListener('click',()=>loadPreset((Math.max(0,state.patch)+1)%16));$('#init').addEventListener('click',()=>loadPreset(0));
$('#save').addEventListener('click',()=>{if(hosted)call('file','save');else status('Guardar disponible en el plugin',true)});$('#load').addEventListener('click',()=>{if(hosted)call('file','load');else status('Cargar disponible en el plugin',true)});
$('#panic').addEventListener('click',()=>{releaseKeys();call('panic')});$('#help').addEventListener('click',()=>$('#help-dialog').showModal());$('#close-help').addEventListener('click',()=>$('#help-dialog').close());
const pressed=new Map(),keyElements=new Map();let pointerKey=null;
function keyNote(note,on){if(on){pressed.set(note,true);keyElements.get(note)?.classList.add('on')}else{pressed.delete(note);keyElements.get(note)?.classList.remove('on')}call('note',note,on)}
function releaseKeys(){window.abortPitoPreview?.();for(const n of [...pressed.keys()])keyNote(n,false);pointerKey=null}
const whites=[0,2,4,5,7,9,11];for(let octave=0;octave<2;octave++)for(let wi=0;wi<7;wi++){const n=48+octave*12+whites[wi],b=document.createElement('button');b.className='key';b.dataset.note=n;b.setAttribute('aria-label','Nota MIDI '+n);if(wi===0)b.innerHTML='<span>C'+(3+octave)+'</span>';$('#keyboard').append(b);keyElements.set(n,b)}
for(let octave=0;octave<2;octave++)for(const [pitch,pos]of [[1,1],[3,2],[6,4],[8,5],[10,6]]){const n=49+octave*12+pitch-1,b=document.createElement('button');b.className='key black';b.dataset.note=n;b.style.left=((octave*7+pos)/14*100-2.35)+'%';b.setAttribute('aria-label','Nota MIDI '+n);$('#keyboard').append(b);keyElements.set(n,b)}
$('#keyboard').addEventListener('pointerdown',e=>{const key=e.target.closest('.key');if(!key)return;e.preventDefault();$('#keyboard').setPointerCapture(e.pointerId);pointerKey=+key.dataset.note;keyNote(pointerKey,true)});
$('#keyboard').addEventListener('pointermove',e=>{if(pointerKey===null)return;const k=document.elementFromPoint(e.clientX,e.clientY)?.closest('.key');if(k&&+k.dataset.note!==pointerKey){keyNote(pointerKey,false);pointerKey=+k.dataset.note;keyNote(pointerKey,true)}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('#keyboard').addEventListener(event,()=>{if(pointerKey!==null){keyNote(pointerKey,false);pointerKey=null}});
for(const [n,b]of keyElements){b.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat){e.preventDefault();keyNote(n,true)}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();keyNote(n,false)}});b.addEventListener('blur',()=>{if(pressed.has(n))keyNote(n,false)})}
window.addEventListener('blur',releaseKeys);document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseKeys()});
function ingest(result){window.receiveOscSamples?.(result.samples);window.receiveMixerLevels?.(result.mixerMeters);window.receiveLfoPositions?.(result.lfoPositions);window.receiveModulationLevels?.(result.modulationLevels);window.receiveRackLevels?.(result.slotLevels,result.slotInputLevels);window.receiveFxMonitoring?.(result.gainReduction,result.tempo);window.receiveImpulses?.(result.irNames);if(result.fxEdition)window.enableFxEdition?.();window.ingestRandomSettings?.(result);let changed=false;for(const s of schema){if(editing.has(s.id)||(localUntil.get(s.id)||0)>performance.now())continue;const v=result[s.id];if(Number.isFinite(v)&&v!==state[s.id]){state[s.id]=v;dirty.add(s.id);changed=true}}
 for(const key of ['peak','peakL','peakR','midiActivity','tempo','voices','patch','scope'])if(result[key]!==undefined)state[key]=result[key];if(changed||result.patch!==undefined)render();
 if(result.editorSizing){maximumScale=result.editorSizing.maximum;const scale=result.editorSizing.scale;for(const o of $('#ui-size').options)o.disabled=+o.value>maximumScale+.002;if(document.activeElement!==$('#ui-size')){const nearest=[...$('#ui-size').options].find(o=>Math.abs(+o.value-scale)<.005);$('#ui-size').value=nearest?nearest.value:'0';}}
 status('ENGINE ONLINE · '+state.voices+'/16 · '+state.tempo.toFixed(1)+' BPM');const db=20*Math.log10(Math.max(state.peak,1e-8));$('#meter').textContent=db<-70?'−∞ dB':db.toFixed(1)+' dB';
 for(const [id,v] of [['#meter-fill',state.peakL],['#meter-fill-r',state.peakR]])$(id).style.width=clamp((20*Math.log10(Math.max(v,1e-8))+60)/60*100,0,100)+'%';
 if(state.midiActivity!==lastMidi){lastMidi=state.midiActivity;midiUntil=performance.now()+200}$('#midi-led').classList.toggle('lit',performance.now()<midiUntil);$('#audio-led').classList.toggle('lit',state.peak>.0001);$('.stereo-meter').classList.toggle('clipping',state.peak>=.99);
 $('#osc1').classList.toggle('signal-active',state.mix<.999||state.fm>.001||state.ring>.5);$('#osc2').classList.toggle('signal-active',state.mix>.001||state.ring>.5);$('#osc3').classList.toggle('signal-active',state.sub>.001);
 $('#amp').classList.toggle('signal-active',state.voices>0);$('#filter-env').classList.toggle('signal-active',state.voices>0);$('.distortion').classList.toggle('signal-active',state.dist>.5);
 const c=$('#scope').getContext('2d');c.clearRect(0,0,420,160);c.strokeStyle='#c9e7b0';c.lineWidth=2;c.beginPath();(state.scope||[]).forEach((v,i)=>{const x=i/255*420,y=80-v*220;i?c.lineTo(x,y):c.moveTo(x,y)});c.stroke();
}
let polling=false;async function poll(){if(!hosted||polling||document.hidden)return;polling=true;try{const result=await call('snapshot',window.oscSampleRevision?.()??-1);if(result)ingest(result)}finally{polling=false}}
$('#ui-size').addEventListener('change',async()=>{if(hosted){const result=await call('resize',+$('#ui-size').value);if(result)maximumScale=result.maximum}else{const n=+$('#ui-size').value;$('#hint').textContent=n?('Tamaño elegido: '+Math.round(n*100)+'% · Se aplica en el plugin'):('FIT · Se aplica en el plugin')}});
function resize(){const s=Math.min(window.innerWidth/1360,window.innerHeight/960);$('#instrument').style.transform='scale('+s+')';$('#instrument').style.left=((window.innerWidth-1360*s)/2)+'px';$('#instrument').style.top=((window.innerHeight-960*s)/2)+'px'}
window.addEventListener('resize',resize);resize();render();if(hosted){poll();setInterval(poll,80)}else status('VISTA PREVIA · SIN MOTOR',true);
window.STING_TEST={state,schema,loadPreset,discrete,render,native,hosted};
