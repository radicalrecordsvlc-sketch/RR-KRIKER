'use strict';

const routeCount=12;
const legacyDestinations=specs.route0Dest.choices.split('|');
const extraDestinations=['Resonance','Filter Input','Noise Tone 1','Noise Tone 2','Noise Blend 1','Noise Blend 2','Noise Grain 1','Noise Grain 2','Phase Warp 1','Phase Warp 2'];
const sourceNames=[...specs.route0Source.choices.split('|'),...Array.from({length:8},(_,i)=>'LFO'+(i+3))];
const modulationSources=[1,2,13,14,3,7,8,9,10,11,12];
const sourceColors={1:'#5be5d3',2:'#79baff',3:'#e6ab74',7:'#f5ce75',8:'#a1d982',9:'#bc9bf7',10:'#ef9bbb',11:'#ff9c88',12:'#a8d7f0',13:'#84d4ff',14:'#c39ff1'};
['#83d9a8','#9ab6ef','#ffcd83','#a6dee7','#d6a4e7','#f4ac98'].forEach((color,i)=>{sourceColors[15+i]=color;});
const routeKey=(row,field)=>'route'+row+field;
const readRoute=(row,field)=>{
 const value=state[routeKey(row,field)],extra=state[routeKey(row,'ExtraLfo')];
 const wide=state[routeKey(row,'WideLfo')];
 return field==='Source'&&value===3?(wide>0?14+wide:extra>0?12+extra:value):value;
};
const writeRoute=(row,field,value)=>{
 if(field==='Source')batchParameters(()=>{
  discrete(routeKey(row,'WideLfo'),value>=15?value-14:0);
  discrete(routeKey(row,'ExtraLfo'),value===13||value===14?value-12:0);
  discrete(routeKey(row,field),value>=13?3:value);
 });
 else discrete(routeKey(row,field),value);
};
const extendedOffset=100;
const mixerOffset=200;
const detailOffset=300;
const noiseOffset=400;
const noiseDestinations=['Noise Grain','Noise Drive','Noise Low Cut'];
const detailDestinations=['FM 1 Noise Pitch','FM 2 Noise Pitch','OSC 3 Level','Filter 2 Mix','Filter 2 Drive','Filter Envelope Depth','OSC 3 Table'];
const mixerDestinations=['Filter 2 Cutoff','Filter 2 Resonance'];
const fxOffset=21;
const targets={
 coarse1:1,fine1:1,coarse2:2,fine2:2,cut:3,pw:4,
 fm1Amount:5,fm2Amount:6,wt1Pos:7,wt2Pos:8,osc1Start:7,osc2Start:8,mix:11,extraTune:12,
 fxHigh:13,delayMix:14,reverbMix:15,glitchMix:16,
 res:100,filterInput:101,fm1NoiseTone:102,fm2NoiseTone:103,
 fm1NoiseBlend:104,fm2NoiseBlend:105,fm1NoiseGrain:106,fm2NoiseGrain:107,wt1Warp:108,wt2Warp:109,
 mixF2Cut:200,mixF2Res:201,fm1NoisePitch:300,fm2NoisePitch:301,extraLevel:302,mixF2Wet:303,mixF2Drive:304,env:305,extraOscPosition:306,noiseGrain:400,noiseDrive:401,noiseLowCut:402
};
const routeRows=Array.from({length:routeCount},(_,i)=>i);
let armedSource=0;
const strips=[];

function currentDestination(row){
 const fx=readRoute(row,'FxTarget'),extended=readRoute(row,'Extended'),mixer=readRoute(row,'MixerTarget'),detail=readRoute(row,'DetailTarget');
 const noise=readRoute(row,'NoiseTarget');
 return fx>=0?fxOffset+fx:noise>=0?noiseOffset+noise:detail>=0?detailOffset+detail:mixer>=0?mixerOffset+mixer:extended>=0?extendedOffset+extended:readRoute(row,'Dest');
}
function setDestination(row,destination){
 const fx=destination>=fxOffset&&destination<extendedOffset;
 const extended=destination>=extendedOffset&&destination<mixerOffset;
 const mixer=destination>=mixerOffset&&destination<detailOffset;
 const detail=destination>=detailOffset&&destination<noiseOffset;
 const noise=destination>=noiseOffset;
 writeRoute(row,'NoiseTarget',noise?destination-noiseOffset:-1);
 writeRoute(row,'FxTarget',fx?destination-fxOffset:-1);
 writeRoute(row,'Extended',extended?destination-extendedOffset:-1);
 writeRoute(row,'MixerTarget',mixer?destination-mixerOffset:-1);
 writeRoute(row,'DetailTarget',detail?destination-detailOffset:-1);
 if(!fx&&!extended&&!mixer&&!detail&&!noise)writeRoute(row,'Dest',destination);
}
function targetLabel(slot,index){
 const type=state['slot'+slot+'Type'];
 if(!type)return null;
 const label=index===8?'MIX':index<3?fxTypes[type].labels[index]:fxExtraLabels[type][index-3];
 if(!label||label==='—'||(type===19&&state['slot'+slot+'Algorithm']===4&&[0,2,4].includes(index)))return null;
 return fxTypes[type].name+' '+(slot+1)+' · '+label;
}
function destinationLabel(code){
 if(code>=noiseOffset)return noiseDestinations[code-noiseOffset];
 if(code>=detailOffset)return detailDestinations[code-detailOffset];
 if(code>=mixerOffset)return mixerDestinations[code-mixerOffset];
 if(code>=extendedOffset)return extraDestinations[code-extendedOffset];
 if(code<fxOffset)return legacyDestinations[code];
 const index=code-fxOffset;
 return targetLabel(Math.floor(index/9),index%9)||'FX vacío';
}
function destinationForControl(element){
 if(!element)return null;
 if(element.querySelector('input:disabled'))return null;
 const id=element.dataset.knob||element.dataset.range;
 if(Object.hasOwn(targets,id))return targets[id];
 const match=/^slot(\d+)(Mix|P([1-8]))$/.exec(id||'');
 if(!match)return null;
 const slot=+match[1],index=match[2]==='Mix'?8:+match[3]-1;
 return targetLabel(slot,index)?fxOffset+slot*9+index:null;
}

for(const row of routeRows){
 const old=$('[data-select=route'+row+'Dest]'),select=old.cloneNode(false);
 select.dataset.combinedDest=row;
 old.replaceWith(select);
 select.addEventListener('change',()=>setDestination(row,+select.value));
 const line=select.closest('.matrix-row');
 const oldSource=line.querySelector('[data-select$="Source"]'),source=oldSource.cloneNode(false);
 sourceNames.forEach((name,i)=>source.add(new Option(name,i)));
 source.onchange=()=>writeRoute(row,'Source',+source.value);
 oldSource.replaceWith(source);
 line.dataset.routeRow=row;
 const remove=document.createElement('button');
 remove.type='button';remove.textContent='×';remove.className='route-clear';
 remove.setAttribute('aria-label','Clear modulation route '+(row+1));
 remove.onclick=()=>writeRoute(row,'Source',0);line.append(remove);
}

window.updateFxDestinations=()=>{
 const signature=Array.from({length:8},(_,i)=>state['slot'+i+'Type']+':'+state['slot'+i+'Algorithm']).join('|')
  +document.body.classList.contains('fx-edition');
 for(const select of all('[data-combined-dest]')){
  const row=+select.dataset.combinedDest;
  if(select.dataset.banks!==signature){
   select.dataset.banks=signature;select.replaceChildren();
   const group=(title,options)=>{
    if(!options.length)return;
    const list=document.createElement('optgroup');list.label=title;
    for(const [code,label] of options)list.append(new Option(label,code));
    select.append(list);
   };
   if(!document.body.classList.contains('fx-edition')){
    group('Synth',legacyDestinations.slice(0,13).map((label,i)=>[i,label]));
    group('Synth · character',extraDestinations.map((label,i)=>[extendedOffset+i,label]));
    group('Mixer',mixerDestinations.map((label,i)=>[mixerOffset+i,label]));
    group('Timbre y envolvente',detailDestinations.map((label,i)=>[detailOffset+i,label]));
    group('Noise',noiseDestinations.map((label,i)=>[noiseOffset+i,label]));
   }
   group('Classic FX',legacyDestinations.slice(13).map((label,i)=>[i+13,label]));
   for(let slot=0;slot<8;++slot){
    const options=[];
    for(let n=0;n<9;++n){const label=targetLabel(slot,n);if(label)options.push([fxOffset+slot*9+n,label.split(' · ')[1]]);}
    group('FX '+(slot+1)+' / '+(fxTypes[state['slot'+slot+'Type']]?.name||''),options);
   }
  }
  select.value=currentDestination(row);
  const line=select.closest('.matrix-row');
  line.querySelector('[data-select$="Source"]').value=readRoute(row,'Source');
  line.classList.toggle('route-active',readRoute(row,'Source')!==0);
 }
};

function reportPatch(message){for(const strip of strips)strip.querySelector('output').textContent=message;}
function armSource(source){
 armedSource=source;
 document.body.classList.toggle('patch-armed',!!source);
 for(const strip of strips)for(const button of strip.querySelectorAll('[data-mod-source]'))
  button.setAttribute('aria-pressed',String(+button.dataset.modSource===source));
 document.body.style.setProperty('--armed-color',sourceColors[source]||'#7ad8d7');
 reportPatch(source?'Pulsa varios destinos. Esc para acabar.':'Arrastra una fuente a un mando.');
}
function patch(source,destination){
 const existing=routeRows.find(row=>readRoute(row,'Source')===source&&currentDestination(row)===destination);
 const row=existing??routeRows.find(row=>readRoute(row,'Source')===0);
 if(row===undefined){reportPatch('Matriz llena. Libera una ruta.');return null;}
 if(existing===undefined)batchParameters(()=>{
  setDestination(row,destination);
  writeRoute(row,'Amount',destination<3?.15:.25);
  writeRoute(row,'Source',source);
 });
 if(source<7||source>10)armSource(0);
 reportPatch(sourceNames[source]+' → '+destinationLabel(destination));
 return row;
}

window.detachFxRoutes=banks=>{
 const removed=[];
 for(const row of routeRows){
  const target=readRoute(row,'FxTarget'),source=readRoute(row,'Source');
  if(target<0||!source||!banks.includes(Math.floor(target/9)))continue;
  removed.push({row,target,source,amount:readRoute(row,'Amount')});
  writeRoute(row,'Source',0);
 }
 armSource(0);return removed;
};
window.restoreFxRoutes=removed=>{
 for(const {row,target,source,amount} of removed||[]){
  if(readRoute(row,'Source')===0&&readRoute(row,'FxTarget')===target&&readRoute(row,'Amount')===amount)
   writeRoute(row,'Source',source);
 }
};

function makeModStrip(inRack){
 const strip=document.createElement('div');strip.className='mod-strip';
 const title=document.createElement('strong');title.textContent='MOD PATCH';strip.append(title);
 for(const source of modulationSources.filter(n=>!inRack||n!==11&&n!==12)){
  const button=document.createElement('button');button.type='button';button.textContent=sourceNames[source];
  button.dataset.modSource=source;button.style.setProperty('--mod-color',sourceColors[source]);button.draggable=true;
  button.setAttribute('aria-pressed','false');
  button.onclick=()=>armSource(armedSource===source?0:source);
  button.addEventListener('dragstart',event=>{
   event.dataTransfer.setData('application/x-kricker-mod',String(source));
   event.dataTransfer.effectAllowed='copy';armSource(source);
  });
  button.addEventListener('dragend',()=>{if(armedSource)armSource(0)});
  strip.append(button);
 }
 const status=document.createElement('output');status.setAttribute('aria-live','polite');strip.append(status);
 strips.push(strip);return strip;
}
synthActions.after(makeModStrip(false));
$('#fx-lanes').after(makeModStrip(true));
armSource(0);

const depthPanel=document.createElement('dialog');depthPanel.id='routing-depth';
depthPanel.setAttribute('aria-label','Modulation depth');document.body.append(depthPanel);
function openDepth(destination){
 depthPanel.replaceChildren();
 const title=document.createElement('strong');title.textContent=destinationLabel(destination);depthPanel.append(title);
 for(const row of routeRows.filter(i=>readRoute(i,'Source')&&currentDestination(i)===destination)){
  const entry=document.createElement('label');
  const label=document.createElement('span');label.textContent=sourceNames[readRoute(row,'Source')];entry.append(label);
  const range=document.createElement('input');range.type='range';range.min=-1;range.max=1;range.step=.001;range.value=readRoute(row,'Amount');
  range.setAttribute('aria-label',label.textContent+' modulation depth');
  const db=document.createElement('output');db.textContent=Math.round(+range.value*100)+'%';
  range.addEventListener('input',()=>{writeRoute(row,'Amount',+range.value);db.textContent=Math.round(+range.value*100)+'%'});
  const remove=document.createElement('button');remove.type='button';remove.textContent='QUITAR';
  remove.onclick=()=>{writeRoute(row,'Source',0);openDepth(destination)};
  entry.append(range,db,remove);depthPanel.append(entry);
 }
 const close=document.createElement('button');close.type='button';close.textContent='CERRAR';close.onclick=()=>depthPanel.close();
 depthPanel.append(close);
 if(!depthPanel.open)depthPanel.showModal();
}

function wireDepthIndicator(indicator){
 let drag=null,skipClick=false;
 indicator.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  const row=+indicator.dataset.row;
  drag={row,y:event.clientY,start:readRoute(row,'Amount'),changed:false};
  indicator.setPointerCapture(event.pointerId);
 });
 indicator.addEventListener('pointermove',event=>{
  if(!drag)return;
  const distance=drag.y-event.clientY;
  if(!drag.changed&&Math.abs(distance)<3)return;
  const id=routeKey(drag.row,'Amount');
  if(!drag.changed){drag.changed=true;gesture(id,'begin');editing.add(id);}
  set(id,clamp(drag.start+distance/(event.shiftKey?340:95),-1,1));
 });
 const finish=()=>{
  if(!drag)return;
  if(drag.changed){const id=routeKey(drag.row,'Amount');gesture(id,'end');editing.delete(id);skipClick=true;setTimeout(()=>{skipClick=false},120);}
  drag=null;
 };
 for(const name of ['pointerup','pointercancel','lostpointercapture'])indicator.addEventListener(name,finish);
 indicator.onclick=()=>{if(!skipClick)openDepth(+indicator.dataset.destination);};
}
let visibleModulation=[],connectedKnobs=[];
window.receiveModulationLevels=levels=>{
 if(!Array.isArray(levels))return;visibleModulation=levels;
 for(const {knob,canvas,connections} of connectedKnobs){
  const motion=connections.reduce((sum,{source,row})=>sum+(levels[source]||0)*readRoute(row,'Amount')*.5,0);
  const position=clamp(norm(knob.dataset.knob)+motion,0,1);
  canvas.dataset.modLive=Math.round(position*70)/70;drawKnob(canvas,norm(knob.dataset.knob));
 }
};
function attachTargetMarkers(){
 connectedKnobs=[];
 const linked=new Map();
 for(const row of routeRows){
  const source=readRoute(row,'Source');if(!source)continue;
  const destination=currentDestination(row);
  if(!linked.has(destination))linked.set(destination,[]);
  linked.get(destination).push({source,row});
 }
 for(const knob of all('[data-knob]')){
  const destination=destinationForControl(knob);
  knob.classList.toggle('mod-target',destination!==null);
  const connections=linked.get(destination)||[],old=knob.querySelector('.mod-link'),canvas=knob.querySelector('canvas');
  let up=0,down=0;
  for(const {source,row} of connections){
   const depth=readRoute(row,'Amount')*.5,bipolar=source<=3||source===6;
   up+=bipolar?Math.abs(depth):Math.max(0,depth);down+=bipolar?Math.abs(depth):Math.max(0,-depth);
  }
  canvas.dataset.modUp=up;canvas.dataset.modDown=down;
  if(connections.length){canvas.dataset.modColor=sourceColors[connections[0].source]||'#a3d8e8';connectedKnobs.push({knob,canvas,connections})}
  else{delete canvas.dataset.modLive;delete canvas.dataset.modColor;}
  drawKnob(canvas,norm(knob.dataset.knob));
  if(!connections.length){old?.remove();continue;}
  const label=connections.map(({source})=>sourceNames[source].replace('Macro ','M').replace('Motion','MOT')).join(' + ');
  const indicator=old||document.createElement('button');indicator.type='button';indicator.className='mod-link';
  indicator.textContent=String(connections.length);indicator.setAttribute('aria-label','Modulation for '+destinationLabel(destination));
  indicator.style.setProperty('--mod-color',sourceColors[connections[0].source]||'#6cd4eb');
  indicator.title=label+' · Arrastra para ajustar profundidad · Clic para editar rutas';
  indicator.dataset.row=connections[0].row;indicator.dataset.destination=destination;
  if(!old){wireDepthIndicator(indicator);knob.append(indicator);}
 }
 $('#osc-mix').classList.add('mod-target');
 for(let i=1;i<=4;++i){
  const label=$('#live-macro-'+i);
  if(!label)continue;
  const destinations=routeRows.filter(r=>readRoute(r,'Source')===6+i).map(currentDestination);
  label.textContent=destinations.length?destinations.map(destinationLabel).join(' / '):'Sin ruta';
  label.title=label.textContent;
 }
}
function targetFromEvent(event){return destinationForControl(event.target.closest('[data-knob],#osc-mix'));}
document.addEventListener('pointerdown',event=>{
 if(!armedSource||event.button!==0||event.target.closest('.mod-link,.value-entry'))return;
 const destination=targetFromEvent(event);if(destination===null)return;
 event.preventDefault();event.stopPropagation();patch(armedSource,destination);
},true);
document.addEventListener('dragover',event=>{
 if(!event.dataTransfer.types.includes('application/x-kricker-mod')||targetFromEvent(event)===null)return;
 event.preventDefault();event.dataTransfer.dropEffect='copy';
});
document.addEventListener('drop',event=>{
 const source=Number(event.dataTransfer.getData('application/x-kricker-mod'));
 const destination=targetFromEvent(event);
 if(sourceNames[source]&&source>0&&destination!==null){event.preventDefault();patch(source,destination);}
});
document.addEventListener('keydown',event=>{
 if(!armedSource)return;
 if(event.key==='Escape'){armSource(0);return;}
 if(event.key!=='Enter'&&event.key!==' ')return;
 const target=targetFromEvent(event);if(target===null||event.target.closest('.mod-link,.value-entry'))return;
 event.preventDefault();event.stopPropagation();patch(armedSource,target);
},true);
window.refreshModPatch=()=>{window.updateFxDestinations();attachTargetMarkers();};
const renderBeforeModPatch=window.renderV2;
window.renderV2=()=>{renderBeforeModPatch();window.refreshModPatch();};
render();
