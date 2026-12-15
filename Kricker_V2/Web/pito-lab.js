'use strict';
(()=>{

const makeElement=(tag,className,text)=>{
 const element=document.createElement(tag);
 if(className)element.className=className;
 if(text)element.textContent=text;
 return element;
};
const makeButton=(text,action)=>{
 const button=makeElement('button','',text);button.type='button';button.onclick=action;return button;
};
const labelled=(text,control)=>{
 const label=makeElement('label','lab-field');label.append(makeElement('span','',text),control);return label;
};
const patternOption=(label,items,index=0)=>{
 const node=document.createElement('select');node.setAttribute('aria-label',label);
 items.forEach((name,i)=>node.add(new Option(name,i)));node.value=index;return node;
};
const slider=(label,min,max,step,value)=>{
 const node=document.createElement('input');node.type='range';node.min=min;node.max=max;node.step=step;node.value=value;
 node.setAttribute('aria-label',label);return node;
};

const performancePanel=makeElement('section','synth-section');
performancePanel.id='live-macros';performancePanel.setAttribute('aria-label','Performance macros');
const performanceTitle=makeElement('h2','', 'PERFORMANCE MACROS');
performancePanel.append(performanceTitle);
const macroNodes=$('#macro-knobs');performancePanel.append(macroNodes);
for(let i=1;i<=4;++i){
 const readout=makeElement('div','macro-destination','Sin ruta');readout.id='live-macro-'+i;
 macroNodes.querySelector('[data-knob=macro'+i+']').append(readout);
}
$('.rack').after(performancePanel);

const lab=makeElement('section','synth-section');
lab.id='pito-lab';lab.setAttribute('aria-label','Pito Lab');
const title=makeElement('div','pito-heading');
const heading=makeElement('h2','', 'MOTION LAB');title.append(heading);
title.append(makeElement('p','', 'Genera un pito completo, ajusta el gesto y compara tus variantes.'));
lab.append(title);
const preview=makeElement('canvas','pito-preview');
preview.width=1200;preview.height=250;preview.tabIndex=0;
preview.setAttribute('aria-label','Pitch gesture. Drag to draw, left and right to select a point, up and down to edit.');
const a=patternOption('Gesture A',pitchGestures.map(item=>item.name),0);
const b=patternOption('Gesture B',pitchGestures.map(item=>item.name),2);
const amount=slider('Gesture morph',0,1,.01,.25);
const depth=slider('Pitch depth in semitones',0,12,.25,7);
const division=patternOption('Gesture cycle',specs.l1Div.choices.split('|'),7);
const curve=patternOption('Gesture interpolation',['Steps','Linear','Curve'],2);
const target=patternOption('Destino de Pito Lab',Array.from({length:10},(_,i)=>'LFO '+(i+1)),0);
const morphText=makeElement('output','lab-value'),depthText=makeElement('output','lab-value');
const status=makeElement('output','pito-status');status.setAttribute('role','status');
const controls=makeElement('div','pito-controls');
const blend=labelled('MORPH A → B',amount);blend.append(morphText);
const pitch=labelled('PITCH RANGE',depth);pitch.append(depthText);
controls.append(labelled('GESTURE A',a),labelled('GESTURE B',b),blend,pitch,labelled('CYCLE',division),labelled('CURVE',curve),labelled('DESTINO',target));
lab.append(controls,preview);

const manual=Array(16).fill(null);
let drawing=null,pointFocus=0;
function points(){
 const blend=+amount.value,left=pitchGestures[+a.value].points,right=pitchGestures[+b.value].points;
 return left.map((x,i)=>manual[i]??x+(right[i]-x)*blend);
}
function redrawPito(){
 const ctx=preview.getContext('2d'),width=preview.width,height=preview.height,values=points();
 const surface=ctx.createLinearGradient(0,0,0,height);surface.addColorStop(0,'#1a2e3b');surface.addColorStop(1,'#0c1826');
 ctx.fillStyle=surface;ctx.fillRect(0,0,width,height);
 ctx.strokeStyle='#71aabb32';ctx.lineWidth=1;
 for(let i=0;i<=16;++i){const x=width*i/16;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke()}
 for(let i=1;i<4;++i){const y=height*i/4;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke()}
 const range=+depth.value;
 const valueAt=pos=>{
  const index=Math.min(15,Math.floor(pos)),next=(index+1)%16;
  const t=pos-index,blend=+curve.value===0?0:+curve.value===2?t*t*(3-2*t):t;
  return values[index]+(values[next]-values[index])*blend;
 };
 ctx.beginPath();ctx.moveTo(0,height*.5);
 for(let x=0;x<=width;++x)ctx.lineTo(x,height*.5-valueAt(x*16/width)*range/12*height*.43);
 ctx.lineTo(width,height*.5);ctx.closePath();
 const area=ctx.createLinearGradient(0,0,0,height);area.addColorStop(0,'#84ffe867');area.addColorStop(1,'#56abc12a');
 ctx.fillStyle=area;ctx.fill();
 ctx.beginPath();
 for(let x=0;x<=width;++x){const y=height*.5-valueAt(x*16/width)*range/12*height*.43;x?ctx.lineTo(x,y):ctx.moveTo(x,y);}
 ctx.strokeStyle='#74f7d8';ctx.shadowColor='#65d9c6';ctx.shadowBlur=6;ctx.lineWidth=2;ctx.stroke();ctx.shadowBlur=0;
 for(let i=0;i<values.length;++i){
  const y=height*.5-values[i]*range/12*height*.43;
  ctx.fillStyle=manual[i]!==null?'#ffc68d':'#80d6d5';
  ctx.beginPath();ctx.arc(width*i/16,y,drawing?.index===i||document.activeElement===preview&&pointFocus===i?5:3,0,Math.PI*2);ctx.fill();
 }
 morphText.textContent=Math.round(+amount.value*100)+'% B';depthText.textContent='±'+range+' st';
}
for(const node of [a,b,amount,depth,division,curve])node.addEventListener('input',()=>{if(node===a||node===b)manual.fill(null);redrawPito()});
function drawPoint(event){
 const box=preview.getBoundingClientRect();
 const index=clamp(Math.round(16*(event.clientX-box.left)/box.width),0,15);
 const range=Math.max(1,+depth.value);
 const value=clamp((.5-(event.clientY-box.top)/box.height)*12/(range*.43),-1,1);
 if(drawing&&drawing.index!==index){
  const count=Math.abs(index-drawing.index),sign=Math.sign(index-drawing.index);
  for(let i=1;i<count;++i)manual[drawing.index+i*sign]=drawing.value+(value-drawing.value)*i/count;
 }
 manual[index]=value;pointFocus=index;drawing={index,value};redrawPito();
}
preview.addEventListener('pointerdown',event=>{
 if(event.button!==0)return;
 preview.focus();preview.setPointerCapture(event.pointerId);drawPoint(event);
});
preview.addEventListener('pointermove',event=>{if(drawing)drawPoint(event)});
for(const name of ['pointerup','pointercancel','lostpointercapture'])preview.addEventListener(name,()=>{
 if(drawing){drawing=null;redrawPito()}
});
preview.addEventListener('keydown',event=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Delete'].includes(event.key))return;
 event.preventDefault();event.stopPropagation();
 if(event.key==='ArrowLeft'||event.key==='ArrowRight')pointFocus=(pointFocus+(event.key==='ArrowLeft'?15:1))%16;
 else if(event.key==='Delete')manual[pointFocus]=null;
 else manual[pointFocus]=clamp(points()[pointFocus]+(event.key==='ArrowUp'?1:-1)*(event.shiftKey?.01:.05),-1,1);
 redrawPito();
});

function applyPito(){
 const n=1+(+target.value),prefix='l'+n,shape=points();
 if(n===1){
  const values={l1Dest:0,l1Amt:+depth.value/12,l1Div:+division.value,l1Sync:1,l1Reset:1,l1Custom:1,l1HiRes:0,l1OneShot:0,l1Curve:+curve.value};
  shape.forEach((value,i)=>values['l1Step'+i]=value);randomApply(values);
 }else{
  const route=patch(n===2?2:n+10,0);
  if(route===null){status.textContent='Libera una ruta en la matriz.';return false;}
  batchParameters(()=>{
   for(const [key,value] of Object.entries({Div:+division.value,Sync:1,Reset:1,Custom:1,HiRes:1,OneShot:0,Curve:+curve.value}))
    discrete(prefix+key,value);
   if(n===2)discrete('l2Amt',0);
   else discrete(prefix+'Amt',1);
   writeRoute(route,'Amount',+depth.value/24);
   for(let i=0;i<64;i++){
    const position=i/4,index=Math.floor(position);
    discrete(prefix+'Point'+i,shape[index]+(shape[(index+1)%16]-shape[index])*(position-index));
   }
  });
 }
 status.textContent='Aplicado a LFO '+n+' · pitch global.';
 return true;
}
let previewTimers=[],previewNote=null;
function stopPreview(){
 previewTimers.forEach(clearTimeout);previewTimers=[];
 if(previewNote!==null)keyNote(previewNote,false);
 previewNote=null;
}
function playPito(apply=true){
 stopPreview();if(apply&&!applyPito())return;
 if(!hosted){status.textContent='Gesto aplicado. Abre el plugin para escucharlo.';return;}
 const step=clamp(60000/(window.krickerTempo||140)*.5,120,400);
 const play=note=>{
  keyNote(note,true);
  if(previewNote!==null&&previewNote!==note)keyNote(previewNote,false);
  previewNote=note;
 };
 [65,72,68,65].forEach((note,i)=>previewTimers.push(setTimeout(()=>play(note),i*step)));
 previewTimers.push(setTimeout(stopPreview,step*4));
}
window.abortPitoPreview=stopPreview;
const actions=makeElement('div','pito-actions');
const applyButton=makeButton('APLICAR A LFO 1',applyPito);
target.onchange=()=>{applyButton.textContent='APLICAR A LFO '+(1+(+target.value));};
actions.append(
 applyButton,
 makeButton('▶ PROBAR GESTO',()=>playPito()),
 makeButton('RESTABLECER DIBUJO',()=>{manual.fill(null);redrawPito();}),
 makeButton('EDITAR CURVA',()=>window.showFullLfo(+target.value)),
 makeButton('VARIAR TIMBRE',()=>{
  const plan=KRICKER_RANDOM.plan;plan.keepGesture=true;
  const changed=randomApply(SynthRandom.variation(schema,state,plan,plan.seed));
  KRICKER_RANDOM.setPlan({...plan,seed:(plan.seed+0x9e3779b9)>>>0});
  status.textContent=changed?'Variante de timbre · '+changed+' controles.':'Activa controles de timbre en Randomize.';
 }),
 makeButton('DESHACER',()=>$('#random-undo').click()));
lab.append(actions,status);
const compare=makeElement('div','pito-compare');
const captured={A:null,B:null};
const gestureControls=[a,b,amount,depth,division,curve,target];
compare.append(makeElement('strong','','COMPARAR TIMBRE Y GESTO'));
for(const name of ['A','B']){
 const use=makeButton('CARGAR '+name,()=>{
  const saved=captured[name];
  randomApply(saved.synth);
  gestureControls.forEach((control,i)=>{control.value=saved.gesture[i]});
  manual.splice(0,16,...saved.drawn);target.onchange();redrawPito();
  status.textContent='Estado '+name+' recuperado.';
 });
 use.disabled=true;
 compare.append(makeButton('CAPTURAR '+name,()=>{
  captured[name]={synth:randomSynthSnapshot(),gesture:gestureControls.map(control=>control.value),drawn:[...manual]};
  use.disabled=false;status.textContent='Estado '+name+' capturado.';
 }),use);
}
lab.append(compare);
const generator=makeElement('section','pito-generator');
const generatorHeader=makeElement('div','pito-generator-header');
generatorHeader.append(makeElement('h3','','GENERADOR NEWSTYLE'));
const seed=makeElement('input');seed.type='number';seed.min='0';seed.max='4294967295';
seed.setAttribute('aria-label','Semilla del Motion Lab');seed.placeholder='Automática';
const family=patternOption('Familia de pito',['Recorrer familias',...SynthRandom.families],0);
const winner=makeElement('output','pito-family');winner.setAttribute('aria-live','polite');
const options=makeElement('div','pito-generator-filters');
const layers=[
 ['PITCH',id=>/^(coarse|fine)/.test(id)],
 ['GESTO',id=>id.startsWith('l1')],
 ['ONDAS',id=>/^wt/.test(id)||id==='mix'],
 ['FM',id=>/^fm/.test(id)],
 ['CONTOUR',id=>/^(amp|attack|decay|sustain|release|cut|res)/.test(id)]
].map(([label,includes])=>{
 const flag=makeElement('input');flag.type='checkbox';flag.checked=true;flag.setAttribute('aria-label',label+' Motion Lab');
 const chip=makeElement('label','pito-layer');chip.append(flag,makeElement('span','',label));options.append(chip);
 return {flag,includes};
});
function generate(){
 const plan=KRICKER_RANDOM.plan;
 for(const [id,rule] of Object.entries(plan.targets))
  if(layers.some(layer=>!layer.flag.checked&&layer.includes(id)))rule.enabled=false;
 const supplied=seed.value!==''&&seed.validity.valid;
 const input=supplied?+seed.value:plan.seed;
 const count=SynthRandom.families.length;
 const next=(+family.value?(input-input%count+(+family.value-1)):input)>>>0;
 const variant=SynthRandom.newstyle(schema,state,plan,next);
 const changes=randomApply(variant.values);
 const changedGesture=Object.keys(variant.values).some(id=>id.startsWith('l1'));
 if(changedGesture){
  for(let i=0;i<16;++i)manual[i]=state['l1Step'+i];
  depth.value=12*state.l1Amt;division.value=state.l1Div;curve.value=state.l1Curve;target.value=0;
  target.onchange();redrawPito();
 }
 if(!supplied)KRICKER_RANDOM.setPlan({...KRICKER_RANDOM.plan,seed:(input+0x9e3779b9)>>>0});
 winner.textContent=changes?variant.name+' · '+next:'Ajustes conservados';
 status.textContent=changes?changes+' controles actualizados.':'Esta semilla ya está aplicada o las capas están bloqueadas.';
}
const generateButton=makeButton('GENERAR PITO',generate);generateButton.className='pito-generate';
generatorHeader.append(winner);
generator.append(generatorHeader,labelled('FAMILIA',family),labelled('SEMILLA',seed),options,generateButton,makeButton('▶ ESCUCHAR TIMBRE',()=>playPito(false)));
title.after(generator);
$('#motion-page').before(lab);redrawPito();

// Keep the carrier, source and spectral dimensions visible in the same workspace.
const noiseSection=makeElement('details','noise-lab');
const noiseSummary=makeElement('summary','','FM NOISE · TONE / BLEND / GRAIN');
noiseSection.append(noiseSummary);
const noiseGrid=makeElement('div','noise-grid');
for(let i=1;i<=2;++i){
 const panel=makeElement('section','noise-channel');
 panel.append(makeElement('h3','','FM '+i+' / NOISE'));
 const row=makeElement('div','knob-row');
 for(const field of ['Tone','Blend','Grain']){
  const id='fm'+i+'Noise'+field;labels[id]=field.toUpperCase();makeKnob(id,row);dirty.add(id);
 }
 panel.append(row);noiseGrid.append(panel);
}
noiseSection.append(noiseGrid);$('.oscillators').append(noiseSection);
render();

})();
