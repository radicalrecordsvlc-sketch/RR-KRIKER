'use strict';
(()=>{
 const modal=document.createElement('dialog');modal.id='synth-editor';
 modal.setAttribute('aria-label','Synth editor');
 const header=document.createElement('div');header.className='synth-editor-top';
 const title=document.createElement('strong');
 const close=document.createElement('button');close.type='button';close.textContent='CERRAR';
 close.onclick=()=>modal.close();
 header.append(title,close);modal.append(header);
 const sections={
  motion:[$('#motion-page'),'MODULATION'],
  matrix:[$('#matrix-details'),'MOD MATRIX'],
  noise:[$('.noise-lab'),'FM NOISE'],
  classic:[$('.base-details'),'CLASSIC FX']
 };
 for(const [section] of Object.values(sections)){section.hidden=true;modal.append(section)}
 $('#instrument').append(modal);
 modal.addEventListener('close',()=>{window.abortPitoPreview?.();render()});
 window.openSynthEditor=(name,pattern)=>{
  const found=sections[name];if(!found||document.body.classList.contains('fx-edition'))return;
  for(const [section] of Object.values(sections))section.hidden=section!==found[0];
  if(found[0].tagName==='DETAILS')found[0].open=true;
  title.textContent=found[1];window.abortPitoPreview?.();
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
  if(pattern){
   $('#pattern-source').value=pattern;
   $('#pattern-source').dispatchEvent(new Event('change'));
  }else render();
 };
 window.openPatternEditor=()=>{
  window.openSynthEditor('motion','motion');
 };
 const anchors=synthActions.querySelector('.synth-anchors');
 anchors.replaceChildren();
 for(const [name,label] of [['noise','FM NOISE'],['motion','LFO / MOTION'],['matrix','MATRIX'],['classic','CLASSIC']]){
  const button=document.createElement('button');button.textContent=label;button.dataset.synthEditor=name;
  button.onclick=()=>window.openSynthEditor(name);
  anchors.append(button);
 }
 for(let i=1;i<=2;++i){
  const button=document.createElement('button');button.type='button';
  button.className='lfo-draw-quick';button.textContent='DRAW';
  button.setAttribute('aria-label','Draw LFO '+i);
  button.onclick=()=>window.openSynthEditor('motion','l'+i);
  $('#lfo'+i+' h2').append(button);
 }
 for(let n=1;n<=2;++n){
  const row=$('#osc'+n+'-v2-knobs'),panel=row.parentElement,original=$('#osc'+n);
  const display=panel.querySelector('.wt-stack-view'),plotLabel=document.createElement('span');
  plotLabel.className='wave-gesture-hint';plotLabel.textContent='X MORPH / Y WARP';
  plotLabel.title='Wavetable: Shift mueve solo el morph. Classic: X cambia de forma e Y ajusta el ancho del pulso.';
  panel.classList.add('oscillator-card');
  const waveSurface=display.parentElement;waveSurface.classList.add('osc-wave-surface');waveSurface.append(plotLabel);
  const chooser=document.createElement('div');chooser.className='osc-wave-settings';
  const fm=document.createElement('div');fm.className='osc-fm-bit';
  const fields=[...panel.querySelectorAll(':scope>label')];
  chooser.append(...fields.slice(0,2));fm.append(...fields.slice(2));
  const pitch='fm'+n+'NoisePitch';
  labels[pitch]='PITCH';makeKnob(pitch,sections.noise[0].querySelectorAll('.noise-channel .knob-row')[n-1]);dirty.add(pitch);
  panel.querySelector('h2').after(chooser,waveSurface);row.after(fm);
  for(const coarseFine of [...original.querySelectorAll('.knob-row .knob')].reverse())row.prepend(coarseFine);
  original.classList.add('osc-classic-choices');
  original.querySelector('h2').hidden=true;
  const oldKnobs=original.querySelector('.knob-row');if(oldKnobs&&!oldKnobs.children.length)oldKnobs.hidden=true;
  chooser.append(original);
 }
 const strip=$('#synth-page .mod-strip'),macros=$('#live-macros');
 for(let i=1;i<=4;++i){
  const source=strip.querySelector('[data-mod-source="'+(6+i)+'"]');
  const knob=macros.querySelector('[data-knob=macro'+i+']');
  const pod=document.createElement('div');pod.className='macro-pod';
  source.before(pod);source.textContent='M'+i;source.setAttribute('aria-label','Macro '+i);
  pod.append(knob,source);
 }
 macros.hidden=true;
 const noise=document.createElement('section');noise.className='panel synth-noise';noise.setAttribute('aria-label','Noise oscillator');
 const noiseTitle=document.createElement('h2');noiseTitle.textContent='NOISE';
 const models=document.createElement('select');models.setAttribute('aria-label','Synth noise texture');
 specs.mixNoiseModel.choices.split('|').forEach((caption,i)=>models.add(new Option(caption,i)));
 models.onchange=()=>discrete('mixNoiseModel',+models.value);
 const texture=document.createElement('canvas');texture.width=166;texture.height=110;texture.setAttribute('aria-label','Noise waveform profile');
 const noiseControls=document.createElement('div');noiseControls.className='knob-row';
 for(const [id,label] of [['mixNoiseLevel','LEVEL'],['mixNoisePan','PAN'],['mixNoisePitch','PITCH'],['mixNoiseColor','COLOR']]){
  labels[id]=label;makeKnob(id,noiseControls);dirty.add(id);
 }
 const activate=event=>{if((event.type!=='pointermove'||event.buttons&1)&&!state.mixerOn&&state.mixNoiseLevel>0)discrete('mixerOn',1)};
 for(const name of ['pointermove','input','wheel','dblclick'])noiseControls.addEventListener(name,activate);
 noiseControls.addEventListener('keydown',event=>queueMicrotask(()=>activate(event)),true);
 const route=document.createElement('select');route.setAttribute('aria-label','Synth noise routing');
 specs.mixNoiseRoute.choices.split('|').forEach((caption,i)=>route.add(new Option(caption,i)));
 route.onchange=()=>discrete('mixNoiseRoute',+route.value);
 const effects=document.createElement('div');effects.className='noise-shaping knob-row';
 for(const [id,label] of [['noiseGrain','GRAIN'],['noiseDrive','DRIVE'],['noiseLowCut','CUT']]){
  labels[id]=label;makeKnob(id,effects);dirty.add(id);
 }
 noise.append(noiseTitle,models,texture,noiseControls,effects,route);
 $('#synth-page .rack').append(noise);
 let lastProfile='';
 const previousRender=window.renderV2;
 window.renderV2=()=>{
  previousRender();
  if(synthPage.hidden)return;
  models.value=state.mixNoiseModel;route.value=state.mixNoiseRoute;
  const key=[state.mixNoiseModel,state.mixNoisePitch,state.mixNoiseColor,state.noiseGrain,state.noiseDrive,state.noiseLowCut].join();
  if(key===lastProfile)return;lastProfile=key;
  const ctx=texture.getContext('2d'),w=texture.width,h=texture.height;
  ctx.fillStyle='#0a1725';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#4f708640';ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();
  const scale=2**(state.mixNoisePitch/12),model=state.mixNoiseModel,color=state.mixNoiseColor;
  ctx.beginPath();
  for(let i=0;i<w;++i){
   const t=i*.21*scale,y=h*.5+h*(.12+color*.19)*(Math.sin(t*7.7)*Math.sin(t*2.7)+(model>1?Math.sin(t*(model+.3))*.75:0));
   const raw=(y-h*.5)/h;
   const grain=state.noiseGrain,drive=state.noiseDrive,lowCut=state.noiseLowCut;
   const stepped=raw+(Math.round(raw*8)/8-raw)*grain;
   const shaped=Math.tanh(stepped*(1+4*drive))*(1-.55*lowCut);
   i?ctx.lineTo(i,h*.5+shaped*h):ctx.moveTo(i,h*.5+shaped*h);
  }
  ctx.strokeStyle='#8fd5d3';ctx.stroke();
 };
 const filter=$('#synth-page .filter'),filterTools=document.createElement('div');
 filterTools.className='filter-tools';
 const bank=document.createElement('select');bank.setAttribute('aria-label','Presets Filter 1');
 const factory=[
  ['Abierto',0,20000,.05,0,0],['Wasp LP',0,4500,.31,0,0],['Sub limpio',2,380,.1,0,0],
  ['Grito mordido',2,4700,.67,1,7],['Nasales',4,920,.62,0,0],
  ['Pito estrecho',4,2470,.83,1,5],['Doble hueco',3,1750,.56,0,0],
  ['Rebote alto',5,1440,.32,0,0],['Aire de ataque',5,6100,.44,1,3],
  ['Metal en notch',1,3350,.54,2,6],['Bajo recortado',2,690,.26,1,2],['Pulso de club',0,5800,.48,1,4]
 ];
 let user=[];
 const storeKey='radical-kricker-filter-presets';
 try{const saved=JSON.parse(localStorage.getItem(storeKey)||'[]');
  if(Array.isArray(saved))user=saved.filter(value=>Array.isArray(value)&&value.length===6&&typeof value[0]==='string'&&value.slice(1).every(Number.isFinite));
 }catch{}
 const rebuild=()=>{
  bank.replaceChildren(new Option('Presets de filtro',''));
  for(const [label,items,offset] of [['Radical',factory,0],['Mis presets',user,factory.length]]){
   if(!items.length)continue;
   const group=document.createElement('optgroup');group.label=label;
   items.forEach((value,i)=>group.append(new Option(value[0],offset+i)));bank.append(group);
  }
 };
 rebuild();bank.onchange=()=>{
  if(bank.value==='')return;
  const values=[...factory,...user][+bank.value];
  batchParameters(()=>['filter','cut','res','filterCharacter','filterInput'].forEach((id,i)=>discrete(id,values[i+1])));
 };
 const save=document.createElement('button');save.type='button';save.textContent='+';save.setAttribute('aria-label','Guardar preset de filtro');
 const dialog=document.createElement('dialog');dialog.id='filter-preset-dialog';
 const form=document.createElement('form');form.method='dialog';
 const name=document.createElement('input');name.placeholder='Nombre del filtro';name.setAttribute('aria-label','Nombre del filtro');name.maxLength=50;name.required=true;
 const accept=document.createElement('button');accept.textContent='Guardar';
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancelar';cancel.onclick=()=>dialog.close();
 const feedback=document.createElement('output');
 form.append(name,accept,cancel,feedback);dialog.append(form);$('#instrument').append(dialog);
 save.onclick=()=>{name.value='';feedback.textContent='';dialog.showModal();name.focus()};
 form.onsubmit=event=>{
  event.preventDefault();
  const title=name.value.trim();if(!title)return;
  const preset=[title,...['filter','cut','res','filterCharacter','filterInput'].map(id=>state[id])];
  const saved=user.filter(item=>item[0]!==title);saved.push(preset);
  try{localStorage.setItem(storeKey,JSON.stringify(saved))}
  catch{feedback.textContent='Se guardó en esta sesión.';}
  user=saved;rebuild();bank.value=String(factory.length+user.length-1);dialog.close();
 };
 filterTools.append(bank,save);
 const nav=document.createElement('div');nav.className='filter-preset-navigation';
 for(const [caption,direction] of [['‹',-1],['›',1]]){
  const step=document.createElement('button');step.type='button';step.textContent=caption;
  step.setAttribute('aria-label',direction<0?'Preset de filtro anterior':'Siguiente preset de filtro');
  step.onclick=()=>{
   const count=bank.options.length-1,previous=bank.selectedIndex-1;
   bank.selectedIndex=1+((previous<0?(direction>0?0:count-1):previous+direction+count)%count);
   bank.dispatchEvent(new Event('change'));
  };
  nav.append(step);
 }
 filterTools.prepend(nav);filter.querySelector('h2').append(filterTools);
 const topology=document.createElement('details');topology.className='filter-topology';
 const stageSummary=document.createElement('summary');stageSummary.textContent='Pendiente';
 const topologyBody=document.createElement('div');topologyBody.className='filter-topology-controls';
 const updateTopology=[];
 for(const [index,name] of [[1,'FILTER 1'],[2,'FILTER 2']]){
  const row=document.createElement('div');row.className='filter-stage-row';
  const model=document.createElement('select'),slope=document.createElement('input'),label=document.createElement('span');
  label.textContent=name;
  for(const [option,text] of ['Fija','Variable'].entries())model.add(new Option(text,option));
  model.setAttribute('aria-label',name+' topology');
  slope.type='range';slope.min='0';slope.max='1';slope.step='.001';slope.setAttribute('aria-label',name+' slope blend');
  model.onchange=()=>discrete('filter'+index+'Studio',+model.value);
  slope.oninput=()=>discrete('filter'+index+'Slope',+slope.value);
  updateTopology.push(()=>{
   model.value=state['filter'+index+'Studio'];slope.value=state['filter'+index+'Slope'];slope.disabled=+model.value===0;
  });
  row.append(label,model,slope);topologyBody.append(row);
 }
 topology.append(stageSummary,topologyBody);filter.querySelector('#response').after(topology);
 const second=document.createElement('section');second.className='synth-filter-two';second.hidden=true;
 second.setAttribute('aria-label','Filtro 2 del Synth');
 const heading=filter.querySelector('h2'),filterTabs=document.createElement('div');filterTabs.className='synth-filter-tabs';
 if(heading.firstChild.nodeType===Node.TEXT_NODE)heading.firstChild.remove();
 const tabs=[1,2].map(n=>{
  const button=document.createElement('button');button.type='button';button.textContent='F'+n;
  button.setAttribute('aria-label','Mostrar filtro '+n);
  button.onclick=()=>{
   filter.dataset.synthFilter=n;
   second.hidden=n!==2;
   tabs.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===n-1)));
   render();
  };
  filterTabs.append(button);return button;
 });
 tabs[0].setAttribute('aria-pressed','true');tabs[1].setAttribute('aria-pressed','false');
 heading.prepend(filterTabs);
 const f2Mode=document.createElement('select');f2Mode.setAttribute('aria-label','Tipo filtro 2 Synth');
 specs.mixF2Mode.choices.split('|').forEach((label,i)=>f2Mode.add(new Option(label,i)));
 f2Mode.onchange=()=>discrete('mixF2Mode',+f2Mode.value);
 const f2Knobs=document.createElement('div');f2Knobs.className='knob-row';
 for(const [id,title] of [['mixF2Cut','CUT'],['mixF2Res','RES'],['mixF2Drive','DRIVE'],['mixF2Wet','MIX'],['mixF2Pan','PAN'],['mixF2Level','LEVEL']]){
  labels[id]=title;makeKnob(id,f2Knobs);dirty.add(id);
 }
 const f2Plot=document.createElement('canvas');f2Plot.width=500;f2Plot.height=176;
 f2Plot.setAttribute('aria-label','Curva filtro 2');f2Plot.className='synth-filter-edit';f2Plot.tabIndex=0;
 const setF2=event=>{
  const rect=f2Plot.getBoundingClientRect();
  batchParameters(()=>{
   if(!event.altKey)set('mixF2Cut',20*1000**clamp((event.clientX-rect.left)/rect.width,0,1));
   if(!event.shiftKey)set('mixF2Res',clamp(1-(event.clientY-rect.top)/rect.height,0,1));
  });
 };
 const f2Keys=['mixF2Cut','mixF2Res'];
 f2Plot.onpointerdown=event=>{
  if(event.button!==0)return;
  f2Plot.setPointerCapture(event.pointerId);
  f2Keys.forEach(id=>{gesture(id,'begin');editing.add(id)});setF2(event);
 };
 f2Plot.onpointermove=event=>{if(f2Plot.hasPointerCapture(event.pointerId))setF2(event)};
 f2Plot.onlostpointercapture=()=>f2Keys.forEach(id=>{editing.delete(id);gesture(id,'end')});
 f2Plot.onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  if(event.key==='ArrowLeft'||event.key==='ArrowRight')discrete('mixF2Cut',state.mixF2Cut*2**(event.key==='ArrowRight'?.2:-.2));
  else discrete('mixF2Res',state.mixF2Res+(event.key==='ArrowUp'?.05:-.05));
 };
 const assignments=document.createElement('div');assignments.className='f2-source-buttons';
 const routeKeys=['mixOsc1Route','mixOsc2Route','mixSubRoute','mixNoiseRoute'];
 const routeControls=routeKeys.map((key,i)=>{
  const button=document.createElement('button');button.type='button';button.textContent=['OSC 1','OSC 2','SUB','NOISE'][i];
  button.onclick=()=>batchParameters(()=>{
   const destination=state[key]===5?4:state[key]===6?4:5;
   discrete(key,destination);if(!state.mixerOn)discrete('mixerOn',1);
  });
  assignments.append(button);return button;
 });
 second.append(f2Mode,f2Plot,assignments,f2Knobs);filter.append(second);
 const previousTopologyRender=window.renderV2;
 window.renderV2=()=>{
  previousTopologyRender();if(topology.open)updateTopology.forEach(update=>update());
  if(!second.hidden&&!synthPage.hidden){
   const mode=state.mixF2Mode,stage=state.filter2Studio?state.filter2Slope:mode===0?0:1;
   drawFilterCurve(f2Plot,state.mixF2Cut,state.mixF2Res,mode,stage,'#82c9f8');
   f2Mode.value=mode;
   routeControls.forEach((node,i)=>node.setAttribute('aria-pressed',String([5,6].includes(state[routeKeys[i]]))));
  }
 };
 topology.addEventListener('toggle',()=>updateTopology.forEach(update=>update()));
 for(const [selector,keys] of [['#amp-env',['attack','decay','sustain','release']],
  ['#filter-env-canvas',['fAttack','fDecay','fSustain','fRelease']]]){
  const graph=$(selector);
  graph.classList.add('editable-envelope');graph.setAttribute('aria-label','Envolvente. Arrastra los nodos para ajustar ataque, decay, sustain y release.');
  let editingNode=null;
  graph.addEventListener('pointerdown',event=>{
   if(event.button!==0)return;
   const {w:width,h:height,points,scale:factor,holdKey,hold}=envelopeGeometry(selector,keys);
   const box=graph.getBoundingClientRect();
   const x=(event.clientX-box.left)*width/box.width,y=(event.clientY-box.top)*height/box.height;
   const handles=[{...points[1],ids:[keys[0]],direction:1},{...points[3],ids:keys.slice(1,3),direction:1},
    {...points[4],ids:[keys[3]],direction:-1}];
   if(hold>0)handles.push({...points[2],ids:[holdKey],direction:1});
   const nearest=handles.reduce((a,b)=>Math.hypot(x-a.x,y-a.y)<Math.hypot(x-b.x,y-b.y)?a:b);
   editingNode={...nearest,x,y,factor,start:Math.sqrt(state[nearest.ids[0]])};
   graph.setPointerCapture(event.pointerId);
   for(const id of editingNode.ids){editing.add(id);gesture(id,'begin')}
  });
  graph.addEventListener('pointermove',event=>{
   if(!editingNode)return;
   const box=graph.getBoundingClientRect();
   const x=(event.clientX-box.left)*graph.width/box.width,y=(event.clientY-box.top)*graph.height/box.height;
   batchParameters(()=>{
    const time=editingNode.start+editingNode.direction*(x-editingNode.x)/editingNode.factor;
    set(editingNode.ids[0],Math.max(0,time)**2);
    if(editingNode.ids.length===2)set(editingNode.ids[1],1-(y-22)/(graph.height-42));
   });
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])graph.addEventListener(name,()=>{
   if(!editingNode)return;
   for(const id of editingNode.ids){editing.delete(id);gesture(id,'end')}
   editingNode=null;
  });
 }
 render();
})();
