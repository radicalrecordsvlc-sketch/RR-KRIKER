'use strict';
(()=>{
 const element=(tag,cls='',text='')=>{
  const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node;
 };
 const button=(caption,action)=>{
  const node=element('button','',caption);node.type='button';node.onclick=action;return node;
 };
 const dialog=element('dialog','wave-draw-dialog');
 const head=element('div','float-header'),title=element('strong');
 head.append(title,button('Cerrar',()=>dialog.close()));
 const graph=element('canvas','wave-draw-canvas');graph.width=896;graph.height=244;
 graph.setAttribute('aria-label','Dibujar ciclo de oscilador');graph.tabIndex=0;
 const tools=element('div','wave-draw-tools');
 const preset=element('select');preset.setAttribute('aria-label','Forma inicial');
 ['Forma inicial','Seno','Triángulo','Sierra','Pulso','Octava','Diente ácido','Plano'].forEach((label,i)=>preset.add(new Option(label,i)));
 const status=element('output');
 const transform=element('select');transform.setAttribute('aria-label','Transformación de onda');
 ['Bend','Mirror','Fold','Sync suave'].forEach((caption,i)=>transform.add(new Option(caption,i)));
 const strength=element('input');strength.type='range';strength.min='0';strength.max='1';strength.step='.01';strength.value='.5';
 strength.setAttribute('aria-label','Intensidad de transformación');
 const transformTools=element('div','wave-draw-tools wave-transform');
 const aux=element('div','wave-osc3-controls');
 const model=element('select');model.setAttribute('aria-label','Modo OSC 3');
 specs.extraOscShape.choices.split('|').forEach((label,i)=>model.add(new Option(label,i)));
 model.onchange=()=>{
  batchParameters(()=>{discrete('extraOscShape',+model.value);discrete('osc3DrawOn',+model.value===4?1:0);});
  points=seed();paint();
 };
 const auxKnobs=element('div','knob-row');
 for(const [id,label] of [['extraLevel','LEVEL'],['extraTune','PITCH'],['extraOscPosition','TABLE']]){
  labels[id]=label;makeKnob(id,auxKnobs);dirty.add(id);
 }
 aux.append(model,auxKnobs);
 let which=1,points=[],previous=null,undo=[],index=0,frame=0,drafts=[];
 const frames=element('div','wave-draw-tools wave-frame-tabs');
 const frameButtons=['FORMA A','FORMA B'].map((name,next)=>button(name,()=>{
  if(next===frame)return;
  drafts[frame]=[...points];frame=next;
  const bPrefix='osc'+which+'DrawB';
  points=drafts[frame]? [...drafts[frame]]:state[bPrefix+'On']
   ?Array.from({length:64},(_,i)=>state[bPrefix+i]):[...drafts[0]];
  undo=[];frameButtons.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===frame)));paint();
 }));
 frames.append(...frameButtons);
 const designs=[null,t=>Math.sin(2*Math.PI*t),t=>1-4*Math.abs(t-.5),t=>2*t-1,t=>t<.5?1:-1,
  t=>Math.sin(2*Math.PI*t)*.55+Math.sin(4*Math.PI*t)*.45,t=>Math.sin(2*Math.PI*t)*.52+Math.sin(10*Math.PI*t)*.35,()=>0];
 const sample=fn=>Array.from({length:64},(_,i)=>fn(i/64));
 function seed(){
  if(state['osc'+which+'DrawOn'])return Array.from({length:64},(_,i)=>state['osc'+which+'DrawPoint'+i]);
  if(which===3){
   const shape=state.extraOscShape;
   if(shape===1||shape===2)return sample(designs[2+shape]);
   if(shape===3)return sample(t=>tablePlots[24+Math.round(state.extraOscPosition*7)][Math.floor(t*128)]);
   return sample(designs[state.extraWave?2:1]);
  }
  if(state['wt'+which]){
   const bank=currentWaveBank(which);
   const frame=bank*8+Math.round(state['wt'+which+'Pos']*7);
   return sample(t=>tablePlots[frame][Math.floor(t*128)]);
  }
  return sample(t=>wave(t,state['wave'+which],.5-state.pw*.48));
 }
 function remember(){undo.push([...points]);if(undo.length>16)undo.shift()}
 function paint(){
  const c=graph.getContext('2d'),w=graph.width,h=graph.height;
  c.fillStyle='#0b1725';c.fillRect(0,0,w,h);
  for(let n=0;n<16;++n){c.strokeStyle='#41677c70';c.beginPath();c.moveTo(n*w/16,0);c.lineTo(n*w/16,h);c.stroke();}
  c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
  c.beginPath();
  for(let i=0;i<=64;++i){const y=h*.5-points[i%64]*h*.44;i?c.lineTo(i*w/64,y):c.moveTo(0,y);}
  c.strokeStyle='#80e5d6';c.lineWidth=2;c.stroke();c.lineWidth=1;
  if(document.activeElement===graph){c.fillStyle='#ffcb8c';c.beginPath();c.arc(index*w/64,h*.5-points[index]*h*.44,4,0,Math.PI*2);c.fill();}
 }
 function draw(event){
  const bounds=graph.getBoundingClientRect();
  index=clamp(Math.round(64*(event.clientX-bounds.left)/bounds.width),0,63);
  const y=clamp((.5-(event.clientY-bounds.top)/bounds.height)/.44,-1,1);
  if(previous&&previous.index!==index){
   const count=Math.abs(index-previous.index),direction=Math.sign(index-previous.index);
   for(let i=1;i<count;++i)points[previous.index+direction*i]=previous.y+(y-previous.y)*i/count;
  }
  points[index]=y;previous={index,y};paint();
 }
 graph.onpointerdown=event=>{
  if(event.button!==0)return;
  remember();graph.focus();graph.setPointerCapture(event.pointerId);draw(event);
 };
 graph.onpointermove=event=>{if(previous)draw(event)};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])graph.addEventListener(name,()=>{previous=null;});
 graph.onkeydown=event=>{
  const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1}[event.key];
  if(delta===undefined)return;event.preventDefault();event.stopPropagation();
  if(event.key==='ArrowLeft'||event.key==='ArrowRight')index=(index+64+delta)%64;
  else{remember();points[index]=clamp(points[index]+delta*(event.shiftKey?.01:.05),-1,1);}
  paint();
 };
 preset.onchange=()=>{const fn=designs[+preset.value];if(fn){remember();points=sample(fn);paint()}preset.value='0'};
 const changeWave=button('Transformar dibujo',()=>{
  const old=points,amount=+strength.value,style=+transform.value;
  const read=t=>{
   const pos=((t%1+1)%1)*64,base=Math.floor(pos),fraction=pos-base;
   return old[base]+(old[(base+1)%64]-old[base])*fraction;
  };
  remember();
  points=sample(t=>{
   const value=read(t);
   if(style===0)return read(t+amount*.85*t*(1-t));
   if(style===1)return value+(read(1-t)-value)*amount;
   if(style===2){const folded=((value*(1+3*amount)+1)%4+4)%4;return 1-Math.abs(folded-2);}
   const doubled=read(t*2);
   return value+(doubled-value)*amount*Math.sin(Math.PI*t)**2;
  });
  paint();status.textContent='Transformación aplicada al dibujo';
 });
 transformTools.append(transform,strength,changeWave);
 const apply=button('Aplicar onda',()=>{
  drafts[frame]=[...points];
  batchParameters(()=>{
   drafts[0].forEach((value,i)=>discrete('osc'+which+'DrawPoint'+i,value));
   if(drafts[1]){
    drafts[1].forEach((value,i)=>discrete('osc'+which+'DrawB'+i,value));
    discrete('osc'+which+'DrawBOn',1);
   }
   if(which<3)discrete('osc'+which+'Sample',0);
   else discrete('extraOscShape',4);
   discrete('osc'+which+'DrawOn',1);
  });
  status.textContent='Onda aplicada al OSC '+which;
 });
 const reset=button('Volver a la fuente',()=>{
  batchParameters(()=>{discrete('osc'+which+'DrawOn',0);discrete('osc'+which+'DrawBOn',0);if(which===3)discrete('extraOscShape',0);});
  frame=0;drafts=[];frameButtons.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===0)));
  points=seed();paint();status.textContent='Fuente restaurada';
 });
 tools.append(preset,apply,button('Deshacer',()=>{if(undo.length){points=undo.pop();paint()}}),reset,status);
 dialog.append(head,aux,frames,graph,transformTools,tools);$('#instrument').append(dialog);
 const open=n=>{
  which=n;undo=[];index=0;previous=null;frame=0;drafts=[];points=seed();aux.hidden=n!==3;
  frameButtons.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===0)));
  title.textContent='OSC '+n+' · FORMA DE ONDA';model.value=state.extraOscShape;
  status.textContent='';dialog.showModal();paint();
 };
 window.openDrawnOsc=open;
 for(let n=1;n<=2;++n){
  const card=$('#osc'+n+'-v2-knobs').parentElement;
  const control=button('DIBUJAR',()=>open(n));control.className='open-wave-draw';
  control.setAttribute('aria-label','Dibujar onda OSC '+n);card.querySelector('h2').append(control);
 }
 const third=button('OSC 3',()=>open(3));third.className='open-osc3';
 third.setAttribute('aria-label','Abrir OSC 3');
 const auxCard=element('section','panel oscillator-card aux-oscillator-card');
 const auxHeader=element('h2','', 'OSC 3');third.textContent='EDITAR';auxHeader.append(third);
 const auxType=element('select');auxType.setAttribute('aria-label','Fuente directa OSC 3');
 specs.extraOscShape.choices.split('|').forEach((label,i)=>auxType.add(new Option(label,i)));
 auxType.onchange=()=>batchParameters(()=>{
  discrete('extraOscShape',+auxType.value);discrete('osc3DrawOn',+auxType.value===4?1:0);
  if(!state.extraLevel)discrete('extraLevel',.22);
 });
 const auxGraph=element('canvas','aux-oscillator-surface');auxGraph.width=260;auxGraph.height=106;
 auxGraph.setAttribute('aria-label','Forma actual del OSC 3');auxGraph.tabIndex=0;
 auxGraph.addEventListener('dblclick',()=>open(3));
 const auxRow=element('div','knob-row');
 for(const id of ['extraTune','extraOscPosition','extraLevel']){makeKnob(id,auxRow);dirty.add(id)}
 const auxSwitch=button('ACTIVAR OSC 3',()=>discrete('extraLevel',state.extraLevel>0?0:.22),'Activar o apagar OSC 3');
 const reduce=element('div','aux-oscillator-footer');reduce.append(auxSwitch);
 auxCard.append(auxHeader,auxType,auxGraph,auxRow,reduce);$('.inline-osc-grid').append(auxCard);
 let auxKey='';
 function paintAux(){
  const shape=state.extraOscShape,morph=state.extraOscPosition,drawn=!!state.osc3DrawOn;
  const points=drawn?Array.from({length:64},(_,i)=>{
   const a=state['osc3DrawPoint'+i],b=state['osc3DrawB'+i];return state.osc3DrawBOn?a+(b-a)*morph:a;
  }):null;
  auxType.value=shape;auxSwitch.setAttribute('aria-pressed',String(state.extraLevel>0));
  const key=[shape,morph,points?.join()].join(':');if(key===auxKey)return;auxKey=key;
  const c=auxGraph.getContext('2d'),w=auxGraph.width,h=auxGraph.height;
  const glass=c.createLinearGradient(0,0,0,h);glass.addColorStop(0,'#2b2e44');glass.addColorStop(1,'#111a2b');
  c.fillStyle=glass;c.fillRect(0,0,w,h);c.lineWidth=1;c.strokeStyle='#b9a2c83f';
  for(let i=1;i<8;i++){const x=w*i/8;c.beginPath();c.moveTo(x,4);c.lineTo(x,h-4);c.stroke();}
  c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.stroke();
  const waveform=Array.from({length:128},(_,i)=>{
   if(points)return points[(i>>1)%64];
   if(shape===3){
    const shift=morph*7,a=Math.floor(shift),b=Math.min(7,a+1);
    const start=tablePlots[24+a][i];return start+(tablePlots[24+b][i]-start)*(shift-a);
   }
   return wave(i/128,shape===1?0:shape===2?1:state.subWave,.5);
  });
  const trace=()=>waveform.forEach((v,i)=>{const x=i*w/127,y=h*(.5-v*.37);i?c.lineTo(x,y):c.moveTo(x,y);});
  c.beginPath();trace();c.lineTo(w,h/2);c.lineTo(0,h/2);c.closePath();
  const fill=c.createLinearGradient(0,0,0,h);fill.addColorStop(0,'#d7adf468');fill.addColorStop(1,'#b898ed13');c.fillStyle=fill;c.fill();
  c.beginPath();trace();c.strokeStyle='#ddc7f7';c.lineWidth=2;c.stroke();
 }

 const prior=window.renderV2;
 window.renderV2=()=>{prior();third.classList.toggle('active',state.extraLevel>0);if(!synthPage.hidden)paintAux()};
 render();
})();
