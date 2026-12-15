'use strict';
(()=>{
 const element=(tag,cls='',text='')=>{
  const node=document.createElement(tag);node.className=cls;if(text)node.textContent=text;return node;
 };
 const select=(title,labels)=>{
  const node=element('select');node.setAttribute('aria-label',title);
  labels.forEach((label,i)=>node.add(new Option(label,i)));return node;
 };
 const button=(label,action,title)=>{
  const node=element('button','',label);node.type='button';node.onclick=action;
  if(title)node.setAttribute('aria-label',title);return node;
 };
 const field=(title,control)=>{
  const node=element('label','lfo-field');node.append(element('span','',title),control);return node;
 };
 const stage=element('section','panel lfo-workbench');stage.id='lfo-workbench';
 stage.setAttribute('aria-label','Editor LFO');
 const head=element('div','lfo-workbench-head');
 const sourceFor=index=>index<2?index+1:index+11;
 const tabs=Array.from({length:10},(_,n)=>{
  const control=button(n<4?'LFO '+(n+1):String(n+1),()=>choose(n),'LFO '+(n+1));
  control.draggable=true;control.title='Selecciona o arrastra LFO '+(n+1)+' a un mando';
  control.ondragstart=event=>{
   event.dataTransfer.setData('application/x-kricker-mod',String(sourceFor(n)));
   event.dataTransfer.effectAllowed='copy';armSource(sourceFor(n));
  };
  control.ondragend=()=>armSource(0);
  return control;
 });
 const mode=select('Modo LFO',['Libre','Retrigger','Envolvente']);
 const shape=select('Interpolación LFO',['Escalones','Lineal','Suave']);
 const tool=element('details','lfo-tools');
 tool.append(element('summary','','⋯'));
 tool.firstChild.setAttribute('aria-label','Herramientas de dibujo LFO');
 const menu=element('div','lfo-tools-menu');
 const grid=select('Rejilla X',['8','16','32','64']);
 const snap=select('Ajuste vertical LFO',['Libre','8 niveles','12 niveles','24 niveles']);
 const pencil=select('Herramienta LFO',['Lápiz','Línea','Nodos']);
 const preset=select('Forma LFO',['Formas','Seno','Triángulo','Sierra','Pulso','Rebote','Plano','Llamada','Trino']);
 const status=element('output','lfo-edit-status');
 let active=0,gridX=16,snapY=0,drawMode=0,stroke=null,focusPoint=0,shapeKey='';
 const undo=Array.from({length:10},()=>[]);
 const back=button('↶',undoShape,'Deshacer dibujo LFO');back.disabled=true;
 const tabsRow=element('div','lfo-tabs-row');tabsRow.append(...tabs);
 const assign=button('ASIGNAR',()=>{const source=sourceFor(active);armSource(armedSource===source?0:source);},'Asignar el LFO activo');
 head.append(tabsRow,shape,assign,back,tool);
 menu.append(field('AJUSTE Y',snap));
 const setup=button('Destinos y ajustes',()=>{
  tool.open=false;
  if(active<2)window.openSynthEditor('motion',prefix());
  else window.openSynthEditor('matrix');
 });
 menu.append(setup);tool.append(menu);
 grid.value='1';
 grid.onchange=()=>{gridX=[8,16,32,64][+grid.value];redraw()};
 snap.onchange=()=>{snapY=[0,8,12,24][+snap.value];redraw()};
 pencil.onchange=()=>{drawMode=+pencil.value;redraw()};
 const canvas=element('canvas','lfo-drawing');canvas.width=900;canvas.height=170;canvas.tabIndex=0;
 const surface=element('div','lfo-play-surface'),playhead=element('i','lfo-playhead');playhead.hidden=true;
 surface.append(canvas,playhead);
 const lane=element('div','lfo-drawing-lane'),modes=element('div','lfo-cycle-modes');
 const modeButtons=['FREE','RETRIG','ENV'].map((name,i)=>button(name,()=>{mode.value=i;mode.onchange()},name+' LFO'));
 modes.append(...modeButtons);lane.append(modes,surface);
 let positions=[];
 function movePlayhead(){
  const value=positions[active];
  playhead.hidden=!Number.isFinite(value)||value<0;
  if(!playhead.hidden)playhead.style.left=(100*value)+'%';
 }
 window.receiveLfoPositions=values=>{if(Array.isArray(values)){positions=values;movePlayhead();}};
 canvas.setAttribute('aria-label','Dibujar forma LFO. Arrastra para dibujar. Flechas para escoger y ajustar un punto.');
 const base=element('div','lfo-workbench-footer');
 const sync=button('SYNC',()=>discrete(prefix()+'Sync',state[prefix()+'Sync']?0:1),'Sincronizar LFO al tempo');
 const speed=element('input','lfo-speed');speed.type='range';speed.min='.02';speed.max='40';speed.step='.01';
 speed.setAttribute('aria-label','Velocidad LFO en hercios');
 const div=select('División musical LFO',specs.l1Div.choices.split('|'));
 const depth=element('input','lfo-depth');depth.type='range';depth.min='0';depth.max='1';depth.step='.001';
 depth.setAttribute('aria-label','Profundidad LFO');
 const amount=element('output','lfo-value');
 const rate=element('output','lfo-value');
 const depthField=field('PROF.',depth);depthField.append(amount);
 const rateField=field('RATE',speed);rateField.append(div,rate);
 const restart=button('↺ REINICIAR',()=>{call('restartLfo',active);status.textContent='Ciclo reiniciado';},'Reiniciar ciclo LFO');
 const shapeBar=element('div','lfo-shape-bar');
 const direction=select('Dirección LFO',['Ida','Invertida','Ping-pong']);
 const effect=select('Efecto de curva LFO',['Sin efecto','Rectificar','Plegar','Escalonar']);
 shapeBar.append(preset,pencil,grid,direction,effect);
 const mods=element('div','lfo-workbench-modifiers'),modifiers=[];
 for(const [suffix,caption,max] of [['Phase','FASE',1],['Smooth','SUAVIZAR',1],['Rise','ENTRADA',2],['Delay','RETARDO',2]]){
  const input=element('input'),readout=element('output');
  input.type='range';input.min='0';input.max=String(max);input.step='.001';input.setAttribute('aria-label',caption+' LFO');
  const label=field(caption,input);label.append(readout);mods.append(label);
  input.oninput=()=>discrete(prefix()+suffix,+input.value);
  modifiers.push({suffix,input,readout});
 }
 direction.onchange=()=>discrete(prefix()+'Direction',+direction.value);
 effect.onchange=()=>discrete(prefix()+'Effect',+effect.value);
 base.append(restart,sync,rateField,depthField,status);
 stage.append(head,lane,shapeBar,base,mods);
 depth.oninput=()=>discrete(prefix()+'Amt',+depth.value);
 div.onchange=()=>discrete(prefix()+'Div',+div.value);
 speed.oninput=()=>discrete(prefix()+'Rate',+speed.value);
 mode.onchange=()=>batchParameters(()=>{
  discrete(prefix()+'OneShot',+mode.value===2?1:0);
  discrete(prefix()+'Reset',+mode.value===0?0:1);
 });
 shape.onchange=()=>discrete(prefix()+'Curve',+shape.value);
 const start=$('#synth-page .rack');
 const bottom=element('div','synth-lower-rack');bottom.append(stage);start.append(bottom);
 const modulationStrip=$('#synth-page .mod-strip'),macroBay=element('div','synth-macro-bay');
 macroBay.append(element('h2','','MACROS'),modulationStrip);bottom.prepend(macroBay);
 const envelopeDialog=element('dialog','envelope-dialog');
 const envelopeTop=element('div','float-header');
 envelopeTop.append(element('strong','','Envolventes'),button('Cerrar',()=>envelopeDialog.close()));
 const envelopeArea=$('.envelope-area'),envelopeTabs=element('div','envelope-tabs');
 for(const [panel,ids] of [['#amp',['ampHold','ampCurve']],['#filter-env',['filterHold','filterCurve']]]){
  for(const [i,id] of ids.entries()){labels[id]=i?'CURVE':'HOLD';const row=$(panel+' .knob-row');makeKnob(id,row);
   if(!i)row.children[0].after(row.lastElementChild);
   dirty.add(id)}
 }
 const envButtons=['AMP','FILTER'].map((name,index)=>button(name,()=>viewEnvelope(index)));
 const envPanels=[...envelopeArea.querySelectorAll('.envelope')];
 function viewEnvelope(index){
  envPanels.forEach((panel,i)=>panel.hidden=i!==index);
  envButtons.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===index)));
 }
 envelopeTabs.append(...envButtons);envelopeDialog.append(envelopeTop);
 const envBay=element('section','panel synth-envelope-bay');
 envBay.append(envelopeTabs,envelopeArea);
 bottom.insertBefore(envBay,stage);
 envelopeDialog.addEventListener('close',()=>envBay.append(envelopeTabs,envelopeArea));
 $('#instrument').append(envelopeDialog);viewEnvelope(0);
 macroBay.append(button('ENVOLVENTES',()=>{
  envelopeDialog.append(envelopeTabs,envelopeArea);envelopeDialog.showModal();render();
 }));
 const legacy=$('.lfo-stack');legacy.classList.add('lfo-legacy-controls');$('#motion-page').append(legacy);legacy.hidden=true;
 $('#pattern-source').addEventListener('change',()=>{legacy.hidden=!['l1','l2'].includes($('#pattern-source').value)});
 const previousPlacement=window.placeWorkspaceControls;
 window.placeWorkspaceControls=name=>{
  previousPlacement?.(name);
  if(name==='mixer')$('#mixer-page .console-lfo-host').append(stage);
  else {bottom.append(stage);macroBay.append(modulationStrip);}
 };
 window.showFullLfo=index=>{$('[data-workspace=synth]').click();choose(index);canvas.focus()};

 function prefix(){return 'l'+(active+1)}
 function sampleCurve(values,t,interpolation,loop){
  const length=values.length,at=clamp(t,0,1)*length;
  const index=Math.min(length-1,Math.floor(at)),next=loop?(index+1)%length:Math.min(length-1,index+1);
  let mix=at-index;
  if(interpolation===0)mix=0;
  else if(interpolation===2)mix=mix*mix*(3-2*mix);
  return values[index]+(values[next]-values[index])*mix;
 }
 function shapePoints(id){
  if(state[id+'Custom']){
   const length=state[id+'HiRes']?64:16,key=id+(length===64?'Point':'Step');
   return Array.from({length},(_,i)=>state[key+i]);
  }
  const shape=state[id+'Wave'];
  return Array.from({length:64},(_,i)=>{
   const phase=i/64;
   return shape===0?2*phase-1:shape===1?(phase<.5?1:-1):shape===2?Math.sin(phase*Math.PI*2):0;
  });
 }
 function remember(id){
  const history=undo[active];
  history.push({id,custom:state[id+'Custom'],hi:state[id+'HiRes'],curve:state[id+'Curve'],
                points:Array.from({length:64},(_,i)=>state[id+'Point'+i])});
  if(history.length>8)history.shift();back.disabled=false;
 }
 function write(points,id){
  for(let i=0;i<points.length;++i)if(state[id+'Point'+i]!==points[i])discrete(id+'Point'+i,points[i]);
 }
 function undoShape(){
  const saved=undo[active].pop();if(!saved)return;
  batchParameters(()=>{
   write(saved.points,saved.id);discrete(saved.id+'Custom',saved.custom);
   discrete(saved.id+'HiRes',saved.hi);discrete(saved.id+'Curve',saved.curve);
  });
  back.disabled=!undo[active].length;status.textContent='Dibujo recuperado';
 }
 function initialize(id){
  if(state[id+'Custom']&&state[id+'HiRes'])return;
  const previous=shapePoints(id),loop=!state[id+'OneShot'];
  const interpolation=state[id+'Custom']?state[id+'Curve']:(state[id+'Wave']===1?0:1);
  batchParameters(()=>{
   write(Array.from({length:64},(_,i)=>sampleCurve(previous,i/64,interpolation,loop)),id);
   discrete(id+'HiRes',1);discrete(id+'Custom',1);
   if(interpolation===0)discrete(id+'Curve',0);
  });
 }
 function choose(index){
  if(stroke)finish();
  active=index;focusPoint=0;status.textContent='';back.disabled=!undo[index].length;movePlayhead();redraw();
 }
 function draw(event){
  const bounds=canvas.getBoundingClientRect();
  const raw=(event.clientX-bounds.left)/bounds.width*64;
  const stride=64/gridX;
  const step=clamp(drawMode===2?Math.round(raw/stride)*stride:Math.round(raw),0,63);
  let value=clamp(1-2*(event.clientY-bounds.top)/bounds.height,-1,1);
  if(snapY&&!event.shiftKey)value=Math.round(value*snapY/2)*2/snapY;
  const previous=stroke.previous;
  function point(index,v){
   const id=stroke.id+'Point'+index;
   if(!stroke.touched.has(id)){gesture(id,'begin');editing.add(id);stroke.touched.add(id);}
   set(id,v);
  }
  batchParameters(()=>{
   if(drawMode===2){
    const from=Math.max(0,step-stride),to=Math.min(63,step+stride);
    for(let i=from;i<step;++i)point(i,stroke.initial[from]+(value-stroke.initial[from])*(i-from)/(step-from));
    for(let i=step+1;i<=to;++i)point(i,value+(stroke.initial[to]-value)*(i-step)/(to-step));
    point(step,value);return;
   }
   const anchor=drawMode===1?stroke.anchor:previous;
   if(drawMode===1&&previous){
    for(let i=Math.min(stroke.anchor.index,previous.index);i<=Math.max(stroke.anchor.index,previous.index);++i)
     point(i,stroke.initial[i]);
   }
   if(anchor&&anchor.index!==step){
    const gap=Math.abs(step-anchor.index),direction=Math.sign(step-anchor.index);
    for(let n=0;n<=gap;++n)point(anchor.index+n*direction,anchor.value+(value-anchor.value)*n/gap);
   }else point(step,value);
  });
  stroke.previous={index:step,value};
  stroke.anchor??=stroke.previous;focusPoint=step;
  status.textContent=(step+1)+'/64 · '+Math.round(value*100)+'%';
 }
 function finish(){
  if(!stroke)return;
  for(const id of stroke.touched){editing.delete(id);gesture(id,'end');}
  stroke=null;redraw();
 }
 canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  const id=prefix();remember(id);initialize(id);canvas.focus();canvas.setPointerCapture(event.pointerId);
  stroke={id,touched:new Set(),initial:shapePoints(id),previous:null,anchor:null};draw(event);
 });
 canvas.addEventListener('pointermove',event=>{if(stroke)draw(event)});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,finish);
 canvas.addEventListener('keydown',event=>{
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Delete'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  if(event.key==='ArrowLeft'||event.key==='ArrowRight')focusPoint=(focusPoint+(event.key==='ArrowLeft'?63:1))%64;
  else {
   const id=prefix();remember(id);initialize(id);
   const key=id+'Point'+focusPoint;
   discrete(key,event.key==='Delete'?0:clamp(state[key]+(event.key==='ArrowUp'?1:-1)*(event.shiftKey?.01:.05),-1,1));
  }
  redraw();
 });
 preset.onchange=()=>{
  const shapes=[null,t=>Math.sin(t*2*Math.PI),t=>1-4*Math.abs(t-.5),t=>2*t-1,t=>t<.5?1:-1,
   t=>Math.sin(10*Math.PI*t)*Math.exp(-4*t),()=>0,t=>Math.sin(Math.PI*t)*Math.cos(3*Math.PI*t),t=>Math.sin(16*Math.PI*t)*Math.sin(Math.PI*t)];
  const fn=shapes[+preset.value];if(!fn)return;
  const id=prefix();remember(id);
  batchParameters(()=>{
   write(Array.from({length:64},(_,i)=>fn(i/64)),id);
   discrete(id+'HiRes',1);discrete(id+'Custom',1);discrete(id+'Curve',+preset.value===4?0:1);
  });
  preset.value='0';tool.open=false;
 };
 function redraw(){
  const id=prefix(),values=shapePoints(id);
  const loop=!state[id+'OneShot'],curve=state[id+'Custom']?state[id+'Curve']:(state[id+'Wave']===1?0:1);
  tabs.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===active)));
  mode.value=loop?(state[id+'Reset']?'1':'0'):'2';modeButtons.forEach((node,i)=>node.setAttribute('aria-pressed',String(i===+mode.value)));shape.value=state[id+'Curve'];
  const synced=!!state[id+'Sync'];sync.setAttribute('aria-pressed',String(synced));
  speed.hidden=synced;div.hidden=!synced;rate.hidden=synced;
  if(document.activeElement!==speed)speed.value=state[id+'Rate'];div.value=state[id+'Div'];
  if(document.activeElement!==depth)depth.value=state[id+'Amt'];
  amount.textContent=Math.round(state[id+'Amt']*100)+'%';rate.textContent=state[id+'Rate'].toFixed(2)+' Hz';
  direction.value=state[id+'Direction'];effect.value=state[id+'Effect'];
  for(const {suffix,input,readout} of modifiers){
   const value=state[id+suffix];
   if(document.activeElement!==input)input.value=value;
   readout.textContent=suffix==='Phase'?Math.round(value*360)+'°':suffix==='Smooth'?Math.round(value*100)+'%':Math.round(value*1000)+' ms';
  }
  const phaseShift=state[id+'Phase'],width=state[id+'Smooth']*.085,fx=+effect.value;
  const key=[active,gridX,snapY,loop,curve,drawMode,phaseShift,width,fx,values.join(),document.activeElement===canvas?focusPoint:-1].join(':');
  if(key===shapeKey)return;shapeKey=key;
  const context=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  context.fillStyle='#0a1524';context.fillRect(0,0,w,h);
  for(let n=0;n<=gridX;++n){
   const x=n/gridX*w;context.beginPath();context.moveTo(x,0);context.lineTo(x,h);
   context.strokeStyle=n%(gridX/4)===0?'#64a4b759':'#6092a32d';context.stroke();
  }
  for(let n=0;n<=(snapY||4);++n){
   const y=8+n/(snapY||4)*(h-16);context.beginPath();context.moveTo(0,y);context.lineTo(w,y);
   context.strokeStyle=n===(snapY||4)/2?'#64a4b770':'#6092a32d';context.stroke();
  }
  const y=value=>8+(1-value)*(h-16)*.5;
  const fill=context.createLinearGradient(0,0,0,h);fill.addColorStop(0,'#73e8cd65');fill.addColorStop(1,'#30a3bd15');
  context.beginPath();context.moveTo(0,h/2);
  for(let x=0;x<=w;++x)context.lineTo(x,y(sampleCurve(values,x/w,curve,loop)));
  context.lineTo(w,h/2);context.closePath();context.fillStyle=fill;context.fill();
  context.beginPath();
  for(let x=0;x<=w;++x){const value=y(sampleCurve(values,x/w,curve,loop));x?context.lineTo(x,value):context.moveTo(x,value);}
  context.lineWidth=2.3;context.shadowBlur=6;context.shadowColor='#36bfc9';context.strokeStyle='#89efd9';context.stroke();context.shadowBlur=0;
  if(width||fx){
   const at=p=>sampleCurve(values,loop?(p+1)%1:clamp(p,0,1),curve,loop);
   context.beginPath();
   for(let x=0;x<=w;++x){
    const p=x/w;let value=at(p);
    if(width)value=.5*value+.25*(at(p-width)+at(p+width));
    if(fx===1)value=Math.abs(value);
    if(fx===2)value=1-Math.abs(value*2);
    if(fx===3)value=Math.round(value*4)/4;
    x?context.lineTo(x,y(value)):context.moveTo(x,y(value));
   }
   context.lineWidth=1.5;context.strokeStyle='#ffcb87';context.stroke();
  }
  const skip=drawMode===2?Math.max(1,values.length/gridX):values.length/16;
  for(let i=0;i<values.length;i+=skip){
   context.fillStyle='#84c5c6';context.beginPath();context.arc(i/values.length*w,y(values[i]),2.4,0,Math.PI*2);context.fill();
  }
  if(document.activeElement===canvas){
   context.fillStyle='#ffcd89';context.beginPath();context.arc(focusPoint/64*w,y(sampleCurve(values,focusPoint/64,curve,loop)),4,0,Math.PI*2);context.fill();
  }
 }
 let library=[];
 try{
  const saved=JSON.parse(localStorage.getItem('kricker-lfo-shape-library')||'[]');
  if(Array.isArray(saved))library=saved.filter(points=>Array.isArray(points)&&points.length===64&&points.every(v=>Number.isFinite(v)&&v>=-1&&v<=1));
 }catch{}
 const stored=select('Formas guardadas',['Mis formas']);
 const populate=()=>{
  stored.replaceChildren(new Option('Mis formas',0));
  library.forEach((_,i)=>stored.add(new Option('Forma '+(i+1),i+1)));
 };
 populate();
 stored.onchange=()=>{
  const points=library[+stored.value-1];if(!points)return;
  const id=prefix();remember(id);batchParameters(()=>{write(points,id);discrete(id+'HiRes',1);discrete(id+'Custom',1);});
  stored.value='0';tool.open=false;
 };
 menu.append(field('BIBLIOTECA',stored),button('Guardar esta forma',()=>{
  const id=prefix(),points=shapePoints(id);
  library.push(Array.from({length:64},(_,i)=>sampleCurve(points,i/64,state[id+'Curve'],!state[id+'OneShot'])));
  try {localStorage.setItem('kricker-lfo-shape-library',JSON.stringify(library));}
  catch {status.textContent='Forma guardada para esta sesión';}
  populate();tool.open=false;
 }));
 const previousRender=window.renderV2;
 window.renderV2=()=>{previousRender();if(stage.getClientRects().length)redraw();};
 render();
})();
