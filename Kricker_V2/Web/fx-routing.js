'use strict';

let laneView='all';
let impulseNames=[];
const routeId=i=>'slot'+i+'Lane';
const typeOf=i=>state['slot'+i+'Type'];
const routeNames=['MAIN','BUS A','BUS B'];
const bandNames=type=>type===22?['MID','SIDE']:type===21?['LOW','MID','HIGH']:['LOW','HIGH'];
function resolvedLane(i) {
 const lane=state[routeId(i)];
 if(lane<3)return lane;
 const owner=Math.floor((lane-3)/3),band=(lane-3)%3;
 return typeOf(i)<20&&typeOf(owner)>=20&&band<bandNames(typeOf(owner)).length?lane:0;
}
function laneName(lane) {
 if(lane<3)return routeNames[lane];
 const owner=Math.floor((lane-3)/3),band=(lane-3)%3;
 return 'S'+(owner+1)+' · '+bandNames(typeOf(owner))[band];
}
window.fxLaneView=()=>laneView;
window.fxAddLane=()=>laneView==='all'?0:Number(laneView);
window.fxVisualOrder=()=>{
 const order=rackOrder();
 const lanes=laneView==='all'?[1,2,0]:[Number(laneView)];
 const main=lanes.flatMap(lane=>order.filter(i=>typeOf(i)&&resolvedLane(i)===lane));
 return main.flatMap(i=>[i,...(typeOf(i)>=20?order.filter(n=>typeOf(n)&&Math.floor((resolvedLane(n)-3)/3)===i):[])]);
};
window.decorateFxLane=(card,i)=>{
 const lane=resolvedLane(i);card.dataset.lane=lane<3?lane:'band';
 card.dataset.routeLabel=laneName(lane);
};
window.addFxRouteControl=(toolbar,i,type)=>{
 const route=document.createElement('select');route.setAttribute('aria-label','Route FX slot '+(i+1));
 routeNames.forEach((name,n)=>route.add(new Option(name,n)));
 if(type<20)for(const owner of rackOrder())if(typeOf(owner)>=20){
  bandNames(typeOf(owner)).forEach((band,n)=>route.add(new Option('S'+(owner+1)+' '+band,3+owner*3+n)));
 }
 route.value=resolvedLane(i);route.onchange=()=>{saveRack();discrete(routeId(i),+route.value)};
 toolbar.append(route);
 if(type>=20){
  const branches=document.createElement('div');branches.className='split-branches';
  bandNames(type).forEach((band,n)=>{
   const lane=3+i*3+n,button=document.createElement('button');
   button.textContent=band+' +';button.title='Add an effect to '+band+' band';
   button.onclick=()=>openBranchMenu(button,lane);branches.append(button);
  });
  toolbar.append(branches);
 }
 const clone=document.createElement('button');clone.textContent='DUPLICATE';clone.setAttribute('aria-label','Duplicate FX slot '+(i+1));
 clone.onclick=async()=>{
  const next=Array.from({length:8},(_,n)=>n).find(n=>!typeOf(n));
  if(next===undefined){$('#rack-message').textContent='Rack completo: elimina un módulo para duplicar.';return}
  const values=slotFields.map(field=>state['slot'+i+field]);
  // Each copy runs in an independent processor. Routes and automation IDs
  // stay attached to the original slot, while the copied settings start equal.
  saveRack();
  if(type===19&&window.irName(i))await call('impulse','copy',next,i);
  const order=rackOrder().filter(n=>n!==next);
  order.splice(order.indexOf(i)+1,0,next);applyRackOrder(order);
  applySlot(next,values);render();
  $('#rack-message').textContent=type>=20?'Divisor duplicado. Añade los módulos de sus bandas.':'Módulo duplicado.';
 };
 toolbar.append(clone);
};
function openBranchMenu(anchor,lane) {
 let menu=$('#fx-branch-picker');if(menu)menu.remove();
 menu=document.createElement('div');menu.id='fx-branch-picker';
 const select=document.createElement('select');select.setAttribute('aria-label','Band effect');
 for(const type of [...primaryEffectIds,18])select.add(new Option(effectMenuName(type),type));
 const add=document.createElement('button');add.textContent='ADD TO '+laneName(lane);
 add.onclick=()=>{if(addRackEffect(+select.value,lane))menu.remove()};
 menu.append(select,add);anchor.closest('.fx-pro-toolbar').after(menu);
 select.focus();
}

window.irName=i=>impulseNames[i]||'';
window.receiveImpulses=names=>{
 if(!Array.isArray(names)||names.join('\u0001')===impulseNames.join('\u0001'))return;
 impulseNames=names;window.renderRack?.();
};
window.addImpulseControls=(toolbar,i)=>{
 const load=document.createElement('button');load.textContent='LOAD IR';load.onclick=()=>call('impulse','load',i);
 const name=window.irName(i);
 toolbar.append(load);
 if(name){
  const label=document.createElement('span');label.className='ir-name';label.textContent=name;label.title=name;toolbar.append(label);
 }
};

const laneTabs=document.createElement('nav');laneTabs.id='fx-lanes';laneTabs.setAttribute('aria-label','FX routing buses');
for(const [id,title] of [['all','ALL SIGNAL PATHS'],['0','MAIN'],['1','BUS A'],['2','BUS B']]){
 const button=document.createElement('button');button.textContent=title;button.dataset.fxLane=id;
 button.setAttribute('aria-pressed',String(id===laneView));
 button.onclick=()=>{
  laneView=id;for(const tab of laneTabs.querySelectorAll('button[data-fx-lane]'))tab.setAttribute('aria-pressed',String(tab===button));
  render();
 };
 laneTabs.append(button);
}
for(const bank of ['A','B']){
 const group=document.createElement('label');group.className='bus-mix';group.textContent=bank+' RETURN';
 const level=document.createElement('input');level.type='range';level.min='0';level.max='1';level.step='.001';level.dataset.range='bus'+bank+'Level';level.value=state[level.dataset.range];
 level.setAttribute('aria-label','Bus '+bank+' return');level.addEventListener('input',()=>discrete(level.dataset.range,+level.value));
 group.append(level);laneTabs.append(group);
}
$('.modular-head').after(laneTabs);
render();
