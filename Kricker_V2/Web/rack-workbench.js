'use strict';

const effectGroups=[
 {name:'Tone',types:[1,13,4]},
 {name:'Dynamics',types:[11]},
 {name:'Space',types:[2,3,19]},
 {name:'Movement',types:[5,6,17]},
 {name:'Pitch & texture',types:[9,14,10]},
 {name:'Routing',types:[18,20,21,22]}
];
const effectDescriptions=[
 '', 'Corte resonante y pendiente', 'Ecos al tempo', 'Cola y difusión', 'Saturación y plegado',
 'Copias moduladas', 'Peine en movimiento', 'Muescas de fase', 'Bits y muestreo', 'Transposición por ventanas',
 'Captura y repetición', 'Control de dinámica', 'Bandas laterales', 'Graves, medios y agudos',
 'Desplazamiento en hercios', 'Resonancia afinada', 'Saturación por bandas', 'Anchura compatible con mono',
 'Estéreo y graves en mono', 'Impulsos propios o internos', 'Ramas de graves y agudos',
 'Tres cadenas por frecuencia', 'Centro y laterales'
];
const catalog=$('#fx-catalog'),catalogButtons=new Map([...catalog.querySelectorAll('button')].map(button=>[+button.dataset.effectType,button]));
const search=document.createElement('input');search.id='fx-library-query';search.type='search';
search.placeholder='Buscar efecto…';search.setAttribute('aria-label','Buscar efecto');
const familyPicker=document.createElement('div');familyPicker.className='fx-library-picker';
let libraryView='effects';
for(const [id,title] of [['effects','Effects'],['routing','Routing']]){
 const button=document.createElement('button');button.type='button';button.textContent=title;button.dataset.libraryView=id;button.setAttribute('aria-pressed',String(id===libraryView));
 button.onclick=()=>{libraryView=id;for(const tab of familyPicker.children)tab.setAttribute('aria-pressed',String(tab===button));filterLibrary()};familyPicker.append(button);
}
catalog.before(familyPicker,search);
for(const group of effectGroups){
 const section=document.createElement('section');section.className='fx-library-group';section.dataset.librarySection=group.name==='Routing'?'routing':'effects';
 const title=document.createElement('h3');title.textContent=group.name;section.append(title);
 const buttons=document.createElement('div');buttons.className='fx-library-buttons';
 for(const type of group.types){
  const button=catalogButtons.get(type);button.dataset.effectType=type;
  button.title=effectDescriptions[type];buttons.append(button);
 }
 section.append(buttons);catalog.append(section);
}
function filterLibrary(){
 const phrase=search.value.trim().toLowerCase();
 for(const group of catalog.querySelectorAll('section')){
  let visible=0;
  for(const button of group.querySelectorAll('button')){
   const type=+button.dataset.effectType,name=button.textContent.toLowerCase(),description=effectDescriptions[type].toLowerCase();
   button.hidden=!name.includes(phrase)&&!description.includes(phrase)&&!group.querySelector('h3').textContent.toLowerCase().includes(phrase);
   if(!button.hidden)++visible;
  }
  group.hidden=group.dataset.librarySection!==libraryView||visible===0;
 }
}
search.addEventListener('input',filterLibrary);filterLibrary();

const library=document.createElement('dialog');library.id='fx-library-dialog';
library.setAttribute('aria-label','Añadir efecto');
const libraryHeader=document.createElement('div');libraryHeader.className='float-header';
const libraryTitle=document.createElement('strong');libraryTitle.textContent='Añadir efecto';
const closeLibrary=document.createElement('button');closeLibrary.type='button';closeLibrary.textContent='×';
closeLibrary.setAttribute('aria-label','Cerrar catálogo FX');closeLibrary.onclick=()=>library.close();
libraryHeader.append(libraryTitle,closeLibrary);library.append(libraryHeader,search,familyPicker,catalog);
$('#instrument').append(library);
catalog.addEventListener('click',event=>{if(event.target.closest('button[data-effect-type]'))library.close()});
const rackActions=$('.modular-head>div:last-child');
const addFxButton=document.createElement('button');addFxButton.id='rack-add';addFxButton.type='button';addFxButton.textContent='+ AÑADIR';
addFxButton.onclick=()=>{library.showModal();search.focus()};
const rackMenu=document.createElement('details');rackMenu.className='rack-menu';
const rackSummary=document.createElement('summary');rackSummary.textContent='⋯';rackSummary.setAttribute('aria-label','Opciones del rack');
const rackCommands=document.createElement('div');rackCommands.className='rack-commands';
const patchSwitch=document.createElement('button');patchSwitch.type='button';patchSwitch.textContent='Modulación';
const fxStrip=$('#fx-page .mod-strip');fxStrip.hidden=true;
patchSwitch.onclick=()=>{fxStrip.hidden=!fxStrip.hidden;rackMenu.open=false};
for(const id of ['rack-undo','rack-clear']){
 const command=$('#'+id);command.addEventListener('click',()=>{rackMenu.open=false});
 rackCommands.append(command);
}
const rackPerformance=document.createElement('button');rackPerformance.type='button';rackPerformance.textContent='Glitch principal';
rackPerformance.onclick=()=>{rackMenu.open=false;window.openFxMasterGlitch?.()};
rackCommands.append(patchSwitch,rackPerformance);
rackMenu.append(rackSummary,rackCommands);rackActions.append(addFxButton,rackMenu);
const rackTitle=$('.modular-head h1');rackTitle.textContent='FX RACK';
$('.modular-head small').remove();

const finalGlitch=$('.master-glitch-details');
const finalGlitchDialog=document.createElement('dialog');finalGlitchDialog.id='fx-master-dialog';
const closeGlitch=document.createElement('button');closeGlitch.textContent='CERRAR';closeGlitch.onclick=()=>finalGlitchDialog.close();
finalGlitch.open=true;finalGlitchDialog.append(closeGlitch,finalGlitch);
$('#instrument').append(finalGlitchDialog);
window.openFxMasterGlitch=()=>finalGlitchDialog.showModal();

const overview=document.createElement('nav');overview.id='rack-overview';overview.setAttribute('aria-label','Orden de procesamiento FX');
const rackSidebar=$('.modular-grid aside');
rackSidebar.replaceChildren(overview);
let overviewKey='',focusBank=-1;
function jumpToCard(bank){
 const lane=resolvedLane(bank),root=lane<3?lane:resolvedLane(Math.floor((lane-3)/3));
 if(laneView!=='all'&&Number(laneView)!==root)$('[data-fx-lane="'+root+'"]').click();
 focusBank=-1;render();
 const card=$('.fx-module-card[data-slot="'+bank+'"]');
 card?.scrollIntoView({block:'start',behavior:'smooth'});
 card?.querySelector('.fx-title')?.focus({preventScroll:true});
}
function refreshOverview(){
 const order=rackOrder(),signature=order.map(i=>[i,typeOf(i),state['slot'+i+'On'],resolvedLane(i)].join(':')).join('|')+':'+[laneView,state.mixerOn,state.mixBusARoute,state.mixBusBRoute].join(':');
 if(signature===overviewKey)return;
 overviewKey=signature;overview.replaceChildren();
 for(const lane of [1,2,0]){
  const root=document.createElement('div');root.className='rack-lane-line';root.dataset.overviewLane=lane;
  const name=document.createElement('strong');name.textContent=routeNames[lane];root.append(name);
  const slots=order.filter(i=>typeOf(i)&&resolvedLane(i)===lane);
  if(!slots.length){
   const empty=document.createElement('small');empty.textContent='Directo';root.append(empty);
  }
  for(const slot of slots){
   const chip=document.createElement('button');chip.className='rack-overview-chip';
   chip.style.setProperty('--chip-color',fxAccents[typeOf(slot)]);
   chip.textContent=fxTypes[typeOf(slot)].name;
   chip.classList.toggle('bypassed',!state['slot'+slot+'On']);
   chip.onclick=()=>jumpToCard(slot);root.append(chip);
   if(typeOf(slot)>=20){
    const count=order.filter(i=>typeOf(i)&&Math.floor((resolvedLane(i)-3)/3)===slot).length;
    chip.title=count+' módulos en ramas';
   }
  }
  if(lane!==0){
   const send=document.createElement('span');send.className='rack-send-arrow';
   send.textContent=state.mixerOn&&state['mixBus'+(lane===1?'A':'B')+'Route']?'↳ DIRECT':'↳ MAIN';
   root.append(send);
  }
  overview.append(root);
 }
}

function moveBefore(moving,target){
 if(moving===target||resolvedLane(moving)!==resolvedLane(target))return;
 const order=rackOrder().filter(i=>i!==moving);
 order.splice(order.indexOf(target),0,moving);
 saveRack();applyRackOrder(order);render();
}
let outputPeaks=[],inputPeaks=[],rackActivityKey='';
function paintRackActivity(){
 for(const meter of all('[data-slot-meter]')){
  const slot=+meter.dataset.slotMeter;
  const peaks=[...(inputPeaks[slot]||[0,0]),...(outputPeaks[slot]||[0,0])];
  meter.querySelectorAll('i').forEach((light,i)=>{
   const level=peaks[i]||0,db=20*Math.log10(Math.max(.001,level));
   light.style.transform='scaleX('+clamp((db+60)/60,0,1)+')';
   light.classList.toggle('clip',level>=1);
  });
  const peak=Math.max(...peaks.slice(2));
  meter.classList.toggle('has-signal',peak>.002);
 }
}
window.receiveRackLevels=(levels,input)=>{
 if(!Array.isArray(levels))return;
 outputPeaks=levels;inputPeaks=input||[];if(!$('#fx-page').hidden)paintRackActivity();
};
window.organizeRackCard=(card,bank,type)=>{
 const header=card.querySelector('header'),strong=header.querySelector('strong');
 header.classList.toggle('slot-bypassed',!state['slot'+bank+'On']);
 const identity=document.createElement('div');identity.className='fx-card-identity';
 const title=document.createElement('button');title.type='button';title.className='fx-title';
 title.textContent=strong.textContent;title.draggable=true;title.title='Arrastra para reordenar dentro de la ruta';
 title.onclick=()=>{focusBank=focusBank===bank?-1:bank;render()};
 const detail=document.createElement('small');detail.textContent=effectDescriptions[type];
 identity.append(title,detail);strong.replaceWith(identity);
 const meter=document.createElement('div');meter.className='fx-slot-meter';meter.dataset.slotMeter=bank;
 meter.style.setProperty('--meter-accent',type===11?'#a6e99a':type===10?'#f4af59':'var(--fx-accent)');
 meter.title='Picos estéreo de entrada y salida';meter.setAttribute('role','img');meter.setAttribute('aria-hidden','true');
 for(const label of ['IN','OUT']){
  const stack=document.createElement('span'),caption=document.createElement('b');
  caption.textContent=label;stack.append(caption,document.createElement('i'),document.createElement('i'));meter.append(stack);
 }
 identity.after(meter);
 title.addEventListener('dragstart',event=>{
  event.dataTransfer.setData('application/x-kricker-fx-slot',String(bank));
  event.dataTransfer.effectAllowed='move';
 });
 header.addEventListener('dragover',event=>{
  if(event.dataTransfer.types.includes('application/x-kricker-fx-slot'))event.preventDefault();
 });
 header.addEventListener('drop',event=>{
  const value=event.dataTransfer.getData('application/x-kricker-fx-slot');
  if(value!==''&&Number.isInteger(+value)){event.preventDefault();moveBefore(+value,bank);}
 });
 const toolbar=card.querySelector('.fx-pro-toolbar');
 const more=document.createElement('details');more.className='module-more';
 const moreLabel=document.createElement('summary');moreLabel.textContent='⋯';
 moreLabel.setAttribute('aria-label','Opciones '+fxTypes[type].name+' '+(bank+1));
 const moreCommands=document.createElement('div');moreCommands.className='module-commands';
 for(const button of [...header.querySelectorAll('button:not(.fx-title)')]){
  const command=button.getAttribute('aria-label');
  if(command?.startsWith('Bypass')){
   button.classList.add('module-power');button.textContent='⏻';
   button.setAttribute('aria-pressed',String(!!state['slot'+bank+'On']));
  }else if(!button.classList.contains('fx-title')){
   if(command?.startsWith('Remove'))button.textContent='Quitar';
   else if(command?.endsWith(' up'))button.textContent='Subir';
   else if(command?.endsWith(' down'))button.textContent='Bajar';
   else if(button.textContent==='MOD →')button.textContent='Modulación';
   else if(button.textContent==='PATTERN →')button.textContent='Dibujar patrón';
   moreCommands.append(button);
  }
 }
 for(const node of [...toolbar.children]){
  if(node.getAttribute('aria-label')?.match(/^(Duplicate|Route FX)/)||node.getAttribute('aria-label')?.endsWith('presets'))moreCommands.append(node);
 }
 const reset=document.createElement('button');reset.type='button';reset.textContent='Restablecer ajustes';
 reset.onclick=()=>{
  saveRack();
  const prefix='slot'+bank;
  batchParameters(()=>{
   fxTypes[type].defaults.slice(0,3).forEach((value,i)=>discrete(prefix+'P'+(i+1),value));
   fxExtras[type].forEach((value,i)=>discrete(prefix+'P'+(i+4),value));
   discrete(prefix+'Mix',fxTypes[type].defaults[3]);
   for(const key of ['Algorithm','CompLow','CompHigh','OutTrim'])discrete(prefix+key,specs[prefix+key].def);
  });
 };
 moreCommands.append(reset);
 {
  const output=document.createElement('div');output.className='fx-output-trim knob-row';
  const key='slot'+bank+'OutTrim';labels[key]='TRIM';makeKnob(key,output);dirty.add(key);
  const controls=card.querySelector('.fx-pro-extra');
  if(controls)controls.append(output);else card.append(output);
 }
 more.append(moreLabel,moreCommands);header.append(more);
 moreCommands.addEventListener('click',event=>{if(event.target.closest('button'))more.open=false});
 if([4,6,7,16].includes(type)){
  const drive=type===4||type===16;
  const mode=document.createElement('select');mode.setAttribute('aria-label',drive?'Drive mode':'Modulation effect type');
  for(const [caption,id] of (drive?[['Single band',4],['Multiband',16]]:[['Flanger',6],['Phaser',7]]))mode.add(new Option(caption,id));
  mode.value=type;
  mode.addEventListener('change',()=>{
   const next=+mode.value;if(next===type)return;
   saveRack();batchParameters(()=>{
    const info=fxTypes[next];
    info.defaults.slice(0,3).forEach((value,i)=>discrete('slot'+bank+'P'+(i+1),value));
    fxExtras[next].forEach((value,i)=>discrete('slot'+bank+'P'+(i+4),value));
    discrete('slot'+bank+'Type',next);
   });
  });
  toolbar.prepend(mode);
 }
 if(type===11){
  const settings=document.createElement('div');settings.className='compressor-settings';
  const group=(caption,control)=>{
   const field=document.createElement('label');field.className='compressor-field';
   const label=document.createElement('span');label.textContent=caption;field.append(label,control);return field;
  };
  settings.append(group('MODE',toolbar.querySelector('[data-fx-compressor-mode]')),
   group('DETECTOR',toolbar.querySelector('[aria-label="Compressor detector"]')),
   toolbar.querySelector('[data-gr-slot]'));
  header.after(settings);
  {
   const crosses=document.createElement('div');crosses.className='compressor-crossovers knob-row';
   crosses.dataset.compressorCross=bank;
   const caption=document.createElement('strong');caption.textContent='CRUCES DE BANDA';crosses.append(caption);
   for(const [edge,label] of [['Low','LOW / MID'],['High','MID / HIGH']]){
    const id='slot'+bank+'Comp'+edge;labels[id]=label;makeKnob(id,crosses);dirty.add(id);
   }
   const graph=document.createElement('canvas');
   graph.width=450;graph.height=48;graph.className='compressor-band-graph';
   graph.setAttribute('aria-label','Crossover: drag the left or right boundary');
   const keys=['slot'+bank+'CompLow','slot'+bank+'CompHigh'];
   const position=value=>Math.log(value/40)/Math.log(300);
   let drag=null,last='';
   graph.paint=()=>{
    const values=keys.map(id=>state[id]),hash=values.join();if(hash===last)return;last=hash;
    const c=graph.getContext('2d'),w=graph.width,h=graph.height;
    const edges=[0,...values.map(v=>w*position(v)),w];
    for(let i=0;i<3;++i){
     c.fillStyle=['#24484f','#314951','#423d59'][i];c.fillRect(edges[i],0,edges[i+1]-edges[i],h);
     c.font='11px Consolas';c.fillStyle='#cef0ee';c.textAlign='center';c.fillText(['LOW','MID','HIGH'][i],(edges[i]+edges[i+1])*.5,h-10);
    }
    for(const x of edges.slice(1,3)){c.fillStyle='#abede1';c.fillRect(x-1,0,2,h);c.fillRect(x-4,9,8,7);}
   };
   const getX=event=>{const b=graph.getBoundingClientRect();return clamp((event.clientX-b.left)/b.width,0,1)};
   const move=event=>set(drag,40*300**getX(event));
   graph.onpointerdown=event=>{
    if(event.button!==0)return;
    const x=getX(event);
    drag=Math.abs(x-position(state[keys[0]]))<Math.abs(x-position(state[keys[1]]))?keys[0]:keys[1];
    graph.setPointerCapture(event.pointerId);editing.add(drag);gesture(drag,'begin');move(event);
   };
   graph.onpointermove=event=>{if(drag)move(event)};
   for(const name of ['pointerup','pointercancel','lostpointercapture'])graph.addEventListener(name,()=>{
    if(drag){editing.delete(drag);gesture(drag,'end');drag=null;}
   });
   crosses.append(graph);
   settings.after(crosses);
  }
 }
 card.classList.toggle('fx-card-focused',focusBank===bank);
};
window.fxFocusBank=()=>focusBank;
const renderBeforeWorkbench=window.renderRack;
window.renderRack=()=>{
 renderBeforeWorkbench();
 if($('#fx-page').hidden)return;
 refreshOverview();
 const used=Array.from({length:8},(_,i)=>!!typeOf(i)).filter(Boolean).length;
 const status=used+'/8 módulos'+(used===8?' · Libera una ranura para añadir otro.':'');
 if(rackActivityKey!==status||$('#rack-message').textContent.startsWith('Rack vacío')){
  rackActivityKey=status;$('#rack-message').textContent=status;
 }
 for(const panel of all('[data-compressor-cross]')){
  panel.hidden=state['slot'+panel.dataset.compressorCross+'P7']<.5;
  if(!panel.hidden)panel.querySelector('.compressor-band-graph').paint();
 }
 paintRackActivity();
 const focus=focusBank>=0&&$('.fx-module-card[data-slot="'+focusBank+'"]')?.classList.contains('fx-card-focused');
 $('#fx-chain').classList.toggle('fx-focus-view',!!focus);
};
render();
