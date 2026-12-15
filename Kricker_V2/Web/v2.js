'use strict';
// Glitch is a module inside FX; it is not a top-level instrument section.
const fxSound=document.createElement('div');fxSound.id='fx-sound';while($('#fx-page').firstChild)fxSound.append($('#fx-page').firstChild);
const fxNav=document.createElement('nav');fxNav.className='fx-subnav';fxNav.innerHTML='<button data-fx-view="modular" aria-pressed="true">FX / MODULES</button><button data-fx-view="sound" aria-pressed="false">FX / RACK</button><button data-fx-view="glitch" aria-pressed="false">FX / GLITCH</button>';
$('#fx-page').append(fxNav,fxSound,$('#glitch-page'));fxSound.hidden=true;$('[data-tab=glitch]').remove();
for(const button of all('[data-fx-view]'))button.addEventListener('click',()=>{fxSound.hidden=button.dataset.fxView!=='sound';$('#glitch-page').hidden=button.dataset.fxView!=='glitch';$('#modular-page').hidden=button.dataset.fxView!=='modular';for(const b of all('[data-fx-view]'))b.setAttribute('aria-pressed',String(b===button));render()});
Object.assign(labels,{macro1:'MACRO 1',macro2:'MACRO 2',macro3:'MACRO 3',macro4:'MACRO 4',filterInput:'INPUT',wt1Pos:'TABLE',wt2Pos:'TABLE',fm1Amount:'FM DEPTH',fm2Amount:'FM DEPTH',glitchMix:'MIX',glitchThreshold:'THRESHOLD',motionPitch:'PITCH',motionFilter:'FILTER',motionAmp:'AMP',motionSwing:'SWING',motionSlew:'SMOOTH',motionPhase:'PHASE',extraLevel:'LEVEL',extraTune:'TUNE',fxLow:'LOW CUT',fxHigh:'HIGH CUT',delayFeedback:'FEEDBACK',delayMix:'MIX',reverbSize:'DECAY',reverbDamp:'DAMP',reverbMix:'MIX'});
for(const [parent,ids] of [['#osc1-v2-knobs',['wt1Pos','fm1Amount']],['#osc2-v2-knobs',['wt2Pos','fm2Amount']],['#fx-dist-knobs',['drive','tone']],['#glitch-knobs',['glitchMix','glitchThreshold']],['#motion-knobs',['motionPitch','motionFilter','motionAmp','motionSwing','motionSlew','motionPhase']],['#extra-knobs',['extraLevel','extraTune']],['#fx-filter-knobs',['fxLow','fxHigh']],['#delay-knobs',['delayFeedback','delayMix']],['#reverb-knobs',['reverbSize','reverbDamp','reverbMix']]])for(const id of ids){makeKnob(id,$(parent));dirty.add(id)}
for(const [parent,ids] of [['#macro-knobs',['macro1','macro2','macro3','macro4']],['#filter-input-knob',['filterInput']],['#l1-draw-knobs',['l1Amt','l1Rate']],['#l2-draw-knobs',['l2Amt','l2Rate']]])for(const id of ids){makeKnob(id,$(parent));dirty.add(id)}
for(const tab of all('[data-tab]'))tab.addEventListener('click',()=>{releaseKeys();for(const t of all('[data-tab]'))t.setAttribute('aria-selected',String(t===tab));$('#matrix-page').hidden=tab.dataset.tab!=='matrix';$('#osc-page').hidden=tab.dataset.tab!=='osc';$('.rack').hidden=tab.dataset.tab!=='synth';$('#motion-page').hidden=tab.dataset.tab!=='motion';$('#fx-page').hidden=tab.dataset.tab!=='fx';render()});
const patternBase=()=>{const source=$('#pattern-source').value;if(source==='motion')return 'step';if(source.startsWith('glitch'))return 'slot'+source.slice(6)+'DrawStep';return source+'Step'};
for(let i=0;i<16;i++){const label=document.createElement('label');label.innerHTML='<span>'+String(i+1).padStart(2,'0')+'</span>';const input=document.createElement('input');input.type='range';input.min=-1;input.max=1;input.step=.001;input.setAttribute('aria-label','Pattern point '+(i+1));input.addEventListener('input',()=>discrete(patternBase()+i,+input.value));label.append(input);$('#motion-steps').append(label)}
for(const b of all('[data-pattern]'))b.addEventListener('click',()=>{for(let i=0;i<16;i++){let v=0;if(b.dataset.pattern==='bounce')v=i%4===0?1:i%4===1?.2:i%4===2?-1:-.3;if(b.dataset.pattern==='rise')v=i/15*2-1;if(b.dataset.pattern==='fall')v=1-i/15*2;discrete(patternBase()+i,v)}});
const motionCanvas=$('#motion-curve');
let stroke=null,lastStroke=null;
const touched=new Set();
const undoStroke=document.createElement('button');undoStroke.id='undo-lfo-stroke';undoStroke.textContent='UNDO STROKE';undoStroke.disabled=true;
$('.pattern-buttons').append(undoStroke);
undoStroke.onclick=()=>{
 if(!lastStroke)return;
 for(const [id,value] of lastStroke)discrete(id,value);
 lastStroke=null;undoStroke.disabled=true;
};
function paintPoint(event){
 const rect=motionCanvas.getBoundingClientRect();
 const index=clamp(Math.floor((event.clientX-rect.left)/rect.width*16),0,15);
 const height=clamp(1-2*(event.clientY-rect.top)/rect.height,-1,1);
 function paint(i,value){
  const id=stroke.base+i;
  if(!touched.has(id)){gesture(id,'begin');editing.add(id);touched.add(id);stroke.previous.set(id,state[id]);}
  set(id,value);
 }
 const previous=stroke.point;
 if(previous&&previous.index!==index){
  const distance=Math.abs(index-previous.index),direction=Math.sign(index-previous.index);
  for(let n=1;n<=distance;++n)paint(previous.index+n*direction,previous.height+(height-previous.height)*n/distance);
 }else paint(index,height);
 stroke.point={index,height};
}
 motionCanvas.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  event.preventDefault();motionCanvas.setPointerCapture(event.pointerId);
  const source=$('#pattern-source').value;if(source==='l1'||source==='l2')discrete(source+'HiRes',0);
  stroke={base:patternBase(),point:null,previous:new Map()};paintPoint(event);
 });
 motionCanvas.addEventListener('pointermove',event=>{if(stroke)paintPoint(event)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])motionCanvas.addEventListener(event,()=>{
  if(!stroke)return;
  lastStroke=stroke.previous;undoStroke.disabled=!lastStroke.size;stroke=null;
  for(const id of touched){editing.delete(id);gesture(id,'end')}
  touched.clear();
 });
window.renderV2=()=>{for(let i=0;i<12;i++)$('#route'+i+'-value').textContent=Math.round(state['route'+i+'Amount']*100)+'%';if($('#motion-page').hidden||!$('#motion-page').getClientRects().length)return;const base=patternBase(),source=$('#pattern-source').value,isLfo=source==='l1'||source==='l2',shape=isLfo?state[source+'Curve']:state.motionShape,swing=isLfo?0:state.motionSwing;const c=motionCanvas.getContext('2d'),w=motionCanvas.width,h=motionCanvas.height;c.clearRect(0,0,w,h);c.lineWidth=1;c.strokeStyle='#29404c';for(let i=0;i<=16;i++){c.beginPath();c.moveTo(i*w/16,0);c.lineTo(i*w/16,h);c.stroke()}c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
 c.beginPath();for(let x=0;x<w;x++){let phase=x/w;const pair=phase*8,group=Math.floor(pair),t=pair-group,split=.5+.25*swing;const p=group*2+(t<split?t/split:1+(t-split)/(1-split)),i=Math.min(15,Math.floor(p));let f=p-i;if(shape===0)f=0;else if(shape===2)f=f*f*(3-2*f);const v=state[base+i]+(state[base+((i+1)%16)]-state[base+i])*f,y=8+(1-v)*(h-16)/2;x?c.lineTo(x,y):c.moveTo(x,y)}c.strokeStyle='#70ebce';c.lineWidth=2;c.stroke();
 all('#motion-steps input').forEach((input,i)=>{if(document.activeElement!==input)input.value=state[base+i]});};
$('#pattern-source').addEventListener('change',()=>{const source=$('#pattern-source').value;$('#motion-controls').hidden=source!=='motion';$('.motion-bottom').hidden=source!=='motion';for(const l of ['l1','l2'])$('#'+l+'-draw-controls').hidden=source!==l;$('#pattern-hint').textContent=source.startsWith('glitch')?'Patrón de captura de este módulo. Bajo: grabar. Alto: disparar.':source==='motion'?'Patrón independiente de 16 puntos.':'Activa DRAW ON. El destino y RESET se ajustan en SYNTH o en MATRIX.';render()});
render();
$('#glitch-edit').addEventListener('click',()=>{if(window.openPatternEditor){window.openPatternEditor();return}$('[data-tab=motion]').click();$('#pattern-source').value='motion';$('#pattern-source').dispatchEvent(new Event('change'))});
