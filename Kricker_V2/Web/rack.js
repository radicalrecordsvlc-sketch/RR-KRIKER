'use strict';
const fxTypes=[null,
 {name:'FILTER',labels:['LOW CUT','HIGH CUT','DRIVE'],defaults:[0,1,0,.8]},
 {name:'DELAY',labels:['DIVISION','FEEDBACK','TONE'],defaults:[7/11,.4,.7,.25]},
 {name:'REVERB',labels:['DECAY','DAMP','WIDTH'],defaults:[.5,.5,.5,.25]},
 {name:'DISTORTION',labels:['DRIVE','TONE','MODE'],defaults:[.25,.7,0,.7]},
 {name:'CHORUS',labels:['RATE','DEPTH','FEEDBACK'],defaults:[.15,.4,.2,.4]},
 {name:'FLANGER',labels:['RATE','DEPTH','FEEDBACK'],defaults:[.1,.5,.4,.4]},
 {name:'PHASER',labels:['RATE','DEPTH','FEEDBACK'],defaults:[.1,.7,.3,.5]},
 {name:'BITCRUSH',labels:['BITS','RATE','DRIVE'],defaults:[.6,.7,0,.5]},
 {name:'PITCH SHIFT',labels:['SEMITONES','WINDOW','FEEDBACK'],defaults:[.75,.4,0,.5]},
 {name:'GLITCH',labels:['MODE','WINDOW','THRESHOLD'],defaults:[0,9/11,.5,.8]},
 {name:'COMPRESSOR',labels:['THRESHOLD','RATIO','RELEASE'],defaults:[.6,.25,.2,1]},
 {name:'RING MOD',labels:['FREQUENCY','STEREO','DRIVE'],defaults:[.4,.5,.1,.5]},
{name:'EQUALIZER',labels:['LOW FREQ','LOW GAIN','MID FREQ'],defaults:[.4,.5,.5,1]},
{name:'FREQUENCY SHIFT',labels:['SHIFT','FINE','FEEDBACK'],defaults:[.5,.5,0,.5]},
{name:'RESONATOR',labels:['TUNING','DECAY','DAMP'],defaults:[.4,.3,.5,.5]},
{name:'MULTIBAND DRIVE',labels:['LOW DRIVE','MID DRIVE','HIGH DRIVE'],defaults:[.2,.3,.3,.6]},
{name:'HYPER / DIMENSION',labels:['RATE','WIDTH','FOCUS'],defaults:[.12,.5,.25,.7]},
{name:'UTILITY',labels:['WIDTH','PAN','HIGH PASS'],defaults:[.5,.5,0,1]},
{name:'CONVOLVE',labels:['SIZE','TONE','DECAY'],defaults:[.4,.7,.5,.38]},
{name:'SPLIT LOW / HIGH',labels:['CROSSOVER','—','LOW GAIN'],defaults:[.48,.5,.5,1]},
{name:'SPLIT LOW / MID / HIGH',labels:['LOW CROSS','HIGH CROSS','LOW GAIN'],defaults:[.35,.55,.5,1]},
{name:'SPLIT MID / SIDE',labels:['—','—','MID GAIN'],defaults:[.5,.5,.5,1]}];
const fxExtras=[null,[0,0,0,0.5,0.5],[0.5,0,0.5,0,0.5],[0,0,1,0.15,0.5],[0,1,0.5,0,0.5],[0.4,0.7,0.3333333333333333,1,0.5],[0.2,0.5,0,1,0.5],[0.45,0.4,0.5,0,0.5],[0,0,0,1,0.5],[0.5,0,0,1,0.5],[0,0,0.45454545454545453,0,1],[0.15,0.2,0,0,1],[0,0,1,0,0.5],[0.5,0.25,0.6,0.5,0.5],[0,0,0,1,0.5],[0.1,0.2,0,0.5,0.5],[0.3,0.6,0,0.75,0.5],[.5,.5,.25,.5,.5],[1,0,0,0,.5],[.1,.4,.5,.8,.5],[.5,.5,.5,.5,.5],[.5,.5,.5,.5,.5],[.5,.5,.5,.5,.5]];
const fxExtraLabels=[null,['RESONANCE','MODE','SLOPE','STEREO','OUTPUT'],['RIGHT TIME','FEEDBACK HP','WIDTH','SATURATION','OUTPUT'],['PREDELAY','LOW CUT','HIGH CUT','EARLY','DIFFUSION'],['LOW CUT','HIGH CUT','BIAS','RECTIFY','OUTPUT'],['DELAY','WIDTH','VOICES','HIGH CUT','OUTPUT'],['DELAY','WIDTH','VOICES','HIGH CUT','OUTPUT'],['CENTER','STAGES','STEREO','POLARITY','OUTPUT'],['DITHER','JITTER','LOW CUT','HIGH CUT','OUTPUT'],['DETUNE','STEREO','LOW CUT','HIGH CUT','OUTPUT'],['ATTACK','RELEASE','CYCLE','PHASE','TONE'],['ATTACK','KNEE','MAKEUP','MODE','STEREO LINK'],['SHAPE','LOW CUT','HIGH CUT','UNIPOLAR','OUTPUT'],['MID GAIN','MID Q','HIGH FREQ','HIGH GAIN','OUTPUT'],['DIRECTION','STEREO','LOW CUT','HIGH CUT','OUTPUT'],['SPREAD','CHARACTER','DRIVE','WIDTH','OUTPUT'],['LOW CROSS','HIGH CROSS','SHAPE','TONE','OUTPUT'],['SIZE','MOTION','HYPER','DIMENSION','OUTPUT'],['LOW PASS','MONO BASS','BASS FREQ','POLARITY','OUTPUT'],['PREDELAY','ATTACK','LOW CUT','WIDTH','OUTPUT'],['HIGH GAIN','—','—','—','—'],['MID GAIN','HIGH GAIN','—','—','—'],['SIDE GAIN','—','—','—','—']];
// The menu is curated. Saved type IDs remain readable in every rack.
const primaryEffectIds=[1,13,4,11,2,3,19,5,6,17,9,14,10];
const effectMenuName=type=>type===4?'DRIVE':type===6?'FLANGER / PHASER':fxTypes[type].name;
const routingEffectIds=[18,20,21,22];
const fxLibraryIds=[...primaryEffectIds,...routingEffectIds];
const modularPage=document.createElement('div');modularPage.id='modular-page';modularPage.innerHTML='<div class="modular-head"><div><small>BUILD / STACK / TRANSFORM</small><h1>FX WORKBENCH<span>08</span></h1></div><div><button id="rack-undo" disabled>UNDO RACK</button><button id="rack-clear">CLEAR</button></div></div><div class="modular-grid"><aside><h2>ADD MODULE</h2><div id="fx-catalog"></div><p>Elige un módulo. Puedes repetirlo.<br>↑ ↓ cambia el orden de proceso.<br>Entrada → ranura 1…8 → salida.</p><button id="rack-glitch-pattern">EDIT GLITCH PATTERN →</button></aside><div class="chain-workspace"><div id="fx-chain"></div><div id="fx-detail"><p>Añade un módulo del catálogo para empezar.</p></div></div></div><div id="rack-message">Ocho ranuras en serie · cada módulo tiene bypass y mezcla.</div>';
$('#fx-page').insertBefore(modularPage,$('#fx-sound'));
let selectedSlot=0,rackSignature='',detailSignature='';const rackHistory=[];
const slotFields=['Type','On','P1','P2','P3','Mix','DrawOn','DrawDest','DrawAmount','DrawDiv','DrawCurve',...Array.from({length:16},(_,i)=>'DrawStep'+i),...['P4','P5','P6','P7','P8','Algorithm','Lane','CompLow','CompHigh','OutTrim']];
function saveRack(){const snapshot=Array.from({length:8},(_,i)=>slotFields.map(f=>state['slot'+i+f]));snapshot.order=Array.from({length:8},(_,i)=>state['rackOrder'+i]);rackHistory.push(snapshot);if(rackHistory.length>24)rackHistory.shift();$('#rack-undo').disabled=false;return snapshot}
function applySlot(i,values){batchParameters(()=>{for(let j=1;j<slotFields.length;j++){const id='slot'+i+slotFields[j];discrete(id,values[j]??specs[id].def)}discrete('slot'+i+'Type',values[0])})}
function addRackEffect(type,lane=window.fxAddLane?.()||0){
 if(!fxTypes[type])return false;
 const index=Array.from({length:8},(_,i)=>i).find(i=>state['slot'+i+'Type']===0);
 if(index===undefined){$('#rack-message').textContent='Rack completo: elimina un módulo para añadir otro.';return false}
 saveRack();window.placeNewFx?.(index);selectedSlot=index;
 applySlot(index,[type,1,...fxTypes[type].defaults,0,0,.5,5,2,...Array.from({length:16},(_,i)=>Math.round(Math.sin(i/16*Math.PI*2)*1000)/1000),...fxExtras[type],0,lane>=3&&type>=20?0:lane]);
 render();return true;
}
for(const type of fxLibraryIds){
 const button=document.createElement('button');button.dataset.effectType=type;button.textContent=effectMenuName(type);
 button.addEventListener('click',()=>addRackEffect(type));$('#fx-catalog').append(button);
}
function removeFxBanks(banks){
 const snapshot=saveRack();
 batchParameters(()=>{
  snapshot.detached=window.detachFxRoutes?.(banks);
  for(const bank of banks)discrete('slot'+bank+'Type',0);
 });
}
$('#rack-undo').addEventListener('click',()=>{
 const previous=rackHistory.pop();
 if(previous)batchParameters(()=>{
  previous.forEach((values,i)=>applySlot(i,values));
  previous.order?.forEach((value,i)=>discrete('rackOrder'+i,value));
  window.restoreFxRoutes?.(previous.detached);
 });
 $('#rack-undo').disabled=!rackHistory.length;
});
$('#rack-clear').addEventListener('click',()=>{
 const occupied=Array.from({length:8},(_,i)=>i).filter(i=>state['slot'+i+'Type']);
 if(occupied.length)removeFxBanks(occupied);
});
$('#rack-glitch-pattern').addEventListener('click',()=>$('#glitch-edit').click());
window.renderRack=()=>{};
const oldRenderV2=window.renderV2;window.renderV2=()=>{oldRenderV2();window.renderRack()};render();
