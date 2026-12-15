'use strict';
// Effect controls share the native parameter banks; moving a card preserves automation.
let fxSignature='';
const typeTag=i=>window.irName?.(i)||'';
const primaryFxControls={
 1:[1,3,2,8],2:[0,1,3,2,8],3:[0,3,1,2,8],4:[0,1,2,3,8],5:[0,1,4,3,8],6:[0,1,2,8],7:[0,3,1,8],8:[0,1,3,8],
 9:[0,1,2,3,8],11:[0,1,3,2,5,8],13:[1,3,6,8],14:[0,1,2,8],17:[1,2,5,8],18:[0,1,4,8],19:[0,3,1,8],
 20:[0,2,3,8],21:[0,1,2,8],22:[2,3,8]
};
function compactControls(type){return primaryFxControls[type]||[0,1,2,8];}
function detailedControls(type){
 return Array.from({length:8},(_,n)=>n).filter(n=>n!==6||type!==11)
  .filter(n=>fxUnit(type,n)&&!compactControls(type).includes(n));
}
for(const button of all('#fx-catalog button'))button.style.setProperty('--fx-accent',fxColors[+button.dataset.effectType]);
const fxAccents=['','#7ce9ce','#8bbdff','#bfa4ff','#ffad73','#6fe2e6','#8acaff','#e9a1f2','#ffd17a','#b79cff','#f99fbb','#a7e8a4','#80e0d1','#77caff','#b5a2ff','#ffcc77','#ff9977','#5ef6b9','#d5ed86','#b2a1ff','#5de4f2','#a5e777','#f98ccd'];
fxTypes[1].labels=['LOW CUT','CUTOFF','DRIVE'];
const fxAlgorithms={13:['Shelves + Bell','Three Bells','Band Limit'],11:['Peak','RMS','Adaptive'],10:['Shared Motion','Own Pattern'],2:['Ping Pong','Stereo','Ducked','Tape'],3:['Hall','Room','Plate','Dark'],19:['Room','Metal','Cabinet','Reverse scatter','User IR'],20:['All bands','Low only','High only'],21:['All bands','Low only','Mid only','High only'],22:['Both paths','Mid only','Side only']};
const fxPresets={3:[['Small room',.13,.6,.6,.18],['Drum booth',.08,.7,.5,.14],['Bright plate',.3,.25,.85,.25],['Dark plate',.35,.8,.75,.3],['Lead chamber',.25,.5,.8,.2],['Wide hall',.55,.45,1,.28],['Dark hall',.6,.8,.9,.3],['Air hall',.7,.2,1,.3],['Long space',.85,.45,1,.4],['Frozen horizon',1,.6,1,.45],['Short slap room',.1,.35,.65,.2],['Metal chamber',.4,.15,.7,.25]],2:[['Tight bounce',8/11,.25,.7,.2],['Dotted lead',6/11,.5,.6,.3],['Dark echoes',5/11,.65,.3,.3]],11:[['Lead glue',.6,.2,.3,1],['Fast control',.45,.5,.1,1]],16:[['Warm low / bright top',.15,.3,.55,.5],['Screech focus',.1,.8,.5,.65],['Full destruction',.7,.85,.8,.7]]};
Object.assign(fxPresets,{
 1:[['Lead cleanup',.2,.9,0,1,0,[.1,0,0,.5,.5]],['Resonant sweep',.06,.53,.2,.9,0,[.28,0,1,.5,.48]],['Telephone',.18,.56,.11,.95,0,[.06,2/3,0,.5,.5]]],
 4:[['Warm edge',.18,.72,0,.38],['Hard screech',.54,.8,.5,.55],['Folded steel',.37,.64,1,.42]],
 5:[['Tight double',.05,.17,.08,.28],['Wide chorus',.1,.42,.16,.44]],
 6:[['Jet sweep',.08,.72,.56,.45],['Fixed comb',0,.02,.56,.4]],
 7:[['Soft phase',.07,.42,.15,.4],['Deep notches',.18,.75,.3,.55]],
 8:[['Digital edge',.64,.52,.08,.32],['Arcade dirt',.32,.21,.2,.53]],
 9:[['Octave up',.75,.34,0,.45],['Octave down',.25,.44,0,.42],['Fifth',.646,.42,.05,.4]],
 10:[['Short repeat',0,1,.48,.8],['Tape dive',1/3,9/11,.49,.8],['Reverse cuts',2/3,7/11,.49,.7],['Hold frame',1,9/11,.49,.7]],
 12:[['Metal air',.52,.3,.05,.32],['Low tremolo',.02,.15,.06,.36]],
 13:[['Lead presence',.34,.42,.59,1,0,[.63,.24,.63,.54,.48]],['Dark cut',.3,.51,.5,1,0,[.55,.18,.58,.3,.5]]],
 14:[['Double drift',.56,.54,.05,.35,0,[1,.1,0,1,.5]],['Metal sideband',.88,.5,.22,.46]],
 15:[['Body resonance',.28,.25,.5,.4],['Metal tube',.56,.53,.7,.39]],
 17:[['Mono-safe space',.1,.48,.28,.8],['Hyper lead',.2,.74,.36,.78,0,[.5,.68,.8,.42,.48]]]
});
fxPresets[2].push(['Ducked dotted',6/11,.52,.66,.36,2],['Tape doubles',7/11,.38,.55,.3,3],['Stereo offset',5/11,.44,.68,.3,1,[.65,.16,.68,.04,.5]]);
fxPresets[3].push(['Vocal booth',.12,.54,.54,.14],['Percussion plate',.24,.47,.8,.18],['Dark warehouse',.79,.72,.88,.36],['Bright lift',.49,.18,1,.18]);
fxPresets[18]=[['Mono low end',.5,.5,0,1,0,[1,1,.45,0,.5]],['Narrow and center',.25,.5,0,1]];
fxPresets[19]=[['Tight room',.2,.65,.38,.28,0],['Metal box',.56,.75,.53,.42,1],['Speaker scatter',.1,.38,.34,.65,2],['Soft reverse',.76,.46,.9,.42,3,[.15,.85,.45,.6,.5]]];
fxPresets[11].push(['RMS body',.54,.22,.21,.9,1,[.08,.32,.11,0,1]],['Adaptive punch',.6,.38,.31,.8,2,[.23,.12,.02,0,1]]);
fxPresets[11].push(['Multiband control',.45,.32,.18,.82,0,[.06,.2,.100,1,1]]);
const fxValue=formatFxValue;
let compressorReadings=[];
window.receiveFxMonitoring=(reduction,bpm)=>{
 if(Number.isFinite(bpm)&&bpm>0)window.krickerTempo=bpm;
 if(Array.isArray(reduction))compressorReadings=reduction;
 updateCompressorMeters();
};
function compressorMeter(slot){
 const meter=document.createElement('div');meter.className='comp-gr';meter.dataset.grSlot=slot;
 const title=document.createElement('span');title.textContent='GAIN REDUCTION';meter.append(title);
 for(let band=0;band<3;++band){
  const row=document.createElement('div');row.className='comp-gr-band';row.dataset.grBand=band;
  const label=document.createElement('small');label.className='comp-gr-label';
  const track=document.createElement('meter');track.min=0;track.max=24;track.value=0;
  const db=document.createElement('output');db.textContent='0.0 dB';row.append(label,track,db);meter.append(row);
 }
 return meter;
}
function updateCompressorMeters(){
 for(const meter of all('[data-gr-slot]')){
  const i=+meter.dataset.grSlot,multi=state['slot'+i+'P7']>=.5;
  for(const row of meter.querySelectorAll('[data-gr-band]')){
   const band=+row.dataset.grBand,label=multi?['LOW','MID','HIGH'][band]:'FULL';
   row.hidden=!multi&&band>0;
   const value=compressorReadings[i]?.[band]||0;
   row.querySelector('small').textContent=label;row.querySelector('meter').value=value;row.querySelector('meter').setAttribute('aria-label',label+' gain reduction');
   row.querySelector('output').textContent=(value>0?'−':'')+value.toFixed(1)+' dB';
  }
 }
}

function fxApplyPreset(i,type,preset){saveRack();for(let n=0;n<3;++n)discrete('slot'+i+'P'+(n+1),preset[n+1]);discrete('slot'+i+'Mix',preset[4]);(preset[6]||fxExtras[type]).forEach((v,n)=>discrete('slot'+i+'P'+(n+4),v));if(type!==3&&preset[5]!==undefined)discrete('slot'+i+'Algorithm',preset[5]);if(type===3){discrete('slot'+i+'Algorithm',/room|booth/i.test(preset[0])?1:/plate|metal/i.test(preset[0])?2:/dark|frozen/i.test(preset[0])?3:0);discrete('slot'+i+'P4',preset[1]*.35);discrete('slot'+i+'P8',.45+preset[1]*.5)}render()}
window.renderRack=()=>{window.updateFxDestinations?.();if($('#fx-page').hidden)return;const signature=rackOrder().map(i=>[i,state['slot'+i+'Type'],state['slot'+i+'On'],state['slot'+i+'Lane'],window.fxLaneView?.(),window.fxFocusBank?.(),typeTag(i),state['slot'+i+'Algorithm']].join(':')).join('|');if(signature!==fxSignature){fxSignature=signature;$('#fx-chain').replaceChildren();for(const i of (window.fxVisualOrder?.()||rackOrder())){const type=state['slot'+i+'Type'];if(!type)continue;const card=document.createElement('article');card.className='fx-module-card fx-pro';card.dataset.slot=i;card.dataset.effect=type;window.decorateFxLane?.(card,i);card.style.setProperty('--fx-accent',fxAccents[type]);const header=document.createElement('header');const name=document.createElement('strong');name.textContent=String(rackOrder().indexOf(i)+1).padStart(2,'0')+' / '+fxTypes[type].name;header.append(name);
 const action=(text,fn,label)=>{const b=document.createElement('button');b.textContent=text;if(label)b.setAttribute('aria-label',label);b.onclick=fn;header.append(b);return b};
 action('MOD →',()=>{if(document.body.classList.contains('fx-edition')){window.fxModDialog.showModal();render();return;}$('[data-workspace=synth]').click();if(window.openSynthEditor)window.openSynthEditor('matrix');else $('#matrix-details').open=true});action(state['slot'+i+'On']?'ON':'OFF',()=>discrete('slot'+i+'On',1-state['slot'+i+'On']),'Bypass FX slot '+(i+1));for(const [text,offset] of [['↑',-1],['↓',1]])action(text,()=>moveFxInstance(i,offset),'Move FX slot '+(i+1)+(offset<0?' up':' down'));if(type===10)action('PATTERN →',()=>{
  const key='glitch'+i,select=$('#pattern-source');
  if(![...select.options].some(o=>o.value===key))select.add(new Option('GLITCH / SLOT '+(i+1),key));
  if(state['slot'+i+'Algorithm']!==1)discrete('slot'+i+'Algorithm',1);
  window.openPatternEditor();select.value=key;select.dispatchEvent(new Event('change'));
 });action('×',()=>removeFxBanks([i]),'Remove FX slot '+(i+1));card.append(header);
 const body=document.createElement('div');body.className='fx-module-body';const badge=document.createElement('div');badge.className='fx-module-badge';badge.innerHTML=type<=12?fxBadge(type,i):'<div class="fx-new-symbol">'+({13:'≋',14:'↗',15:'◎',16:'▂▅▇',17:'◉',18:'⟷',19:'◈',20:'⑂',21:'╂',22:'◐'})[type]+'</div><small>'+fxTypes[type].name+'</small>';body.append(badge);const row=document.createElement('div');row.className='knob-row';body.append(row);const addKnob=(n,parent)=>{const id='slot'+i+(n===8?'Mix':'P'+(n+1));labels[id]=n===8?'MIX':n<3?fxTypes[type].labels[n]:fxExtraLabels[type][n-3];makeKnob(id,parent);const input=knobs.get(id).range;input.setAttribute('aria-label',fxTypes[type].name+' '+labels[id]);if(type===19&&state['slot'+i+'Algorithm']===4&&[0,2,4].includes(n)){input.disabled=true;input.title='La duración y envolvente vienen del archivo de impulso.'}dirty.add(id)};compactControls(type).forEach(n=>addKnob(n,row));const figure=document.createElement('div');figure.className='fx-static-figure';const diagram=document.createElement('canvas');diagram.width=260;diagram.height=94;diagram.setAttribute('role','img');diagram.setAttribute('aria-label',fxTypes[type].name+' diagram');figure.append(diagram);body.append(figure);card.append(body);
 const toolbar=document.createElement('div');toolbar.className='fx-pro-toolbar';window.addFxRouteControl?.(toolbar,i,type);if(type===19)window.addImpulseControls?.(toolbar,i);if(type===11){toolbar.append(compressorMeter(i));const mode=document.createElement('select');mode.dataset.fxCompressorMode=i;mode.setAttribute('aria-label','Compressor mode');mode.add(new Option('Normal',0));mode.add(new Option('Multiband',1));mode.onchange=()=>discrete('slot'+i+'P7',+mode.value);toolbar.append(mode)}if(fxAlgorithms[type]){const select=document.createElement('select');select.dataset.select='slot'+i+'Algorithm';select.setAttribute('aria-label',type===11?'Compressor detector':fxTypes[type].name+' algorithm');fxAlgorithms[type].forEach((name,n)=>{const option=new Option(name,n);if(type===19&&n===4&&!window.irName?.(i))option.disabled=true;select.add(option)});select.value=state[select.dataset.select];select.onchange=()=>discrete(select.dataset.select,+select.value);toolbar.append(select)}if(fxPresets[type]){const select=document.createElement('select');select.setAttribute('aria-label',fxTypes[type].name+' presets');select.innerHTML='<option value="">MODULE PRESETS</option>';fxPresets[type].forEach((p,n)=>{const o=document.createElement('option');o.value=n;o.textContent=p[0];select.append(o)});select.onchange=()=>{if(select.value!=='')fxApplyPreset(i,type,fxPresets[type][+select.value])};toolbar.append(select)}card.append(toolbar);if(fxPlotTypes.has(type))card.append(createFxPlot(i,type));{const extra=document.createElement('div');extra.className='knob-row fx-pro-extra';for(const n of detailedControls(type))addKnob(n,extra);if(extra.childElementCount)card.append(extra);if(type===11){const hint=document.createElement('p');hint.className='fx-pro-note';hint.textContent='MODE: Normal / Multiband · 3 bandas con cruces ajustables · detección independiente por banda';card.append(hint)}}window.organizeRackCard?.(card,i,type);$('#fx-chain').append(card)}if(!all('.fx-module-card').length)$('#fx-chain').innerHTML='<div class="fx-empty-state"><strong>BUILD YOUR SIGNAL.</strong><p>Añade, repite y ordena efectos desde el catálogo.</p></div>';}
for(const card of all('.fx-pro')){const i=+card.dataset.slot,type=state['slot'+i+'Type'];if(type===13){const cuts=state['slot'+i+'Algorithm']===2;for(const p of [2,7]){const gain=card.querySelector('[data-knob=slot'+i+'P'+p+']');if(gain)gain.hidden=cuts;}}const mode=card.querySelector('[data-fx-compressor-mode]');if(mode&&document.activeElement!==mode)mode.value=state['slot'+i+'P7']<.5?0:1;const canvas=card.querySelector('.fx-static-figure canvas'),key=[1,2,3,7].map(n=>state['slot'+i+'P'+n]).join();if(canvas.dataset.curve!==key){canvas.dataset.curve=key;drawFxStaticPreview(canvas,i,type)}card.querySelector('.fx-parameter-graph')?.drawParameters();for(const el of card.querySelectorAll('[data-knob]:not(.compressor-crossovers [data-knob]):not(.fx-output-trim [data-knob])')){const id=el.dataset.knob,n=id.endsWith('Mix')?8:+id.match(/P(\d+)$/)[1]-1;drawKnob(el.querySelector('canvas'),norm(id));el.querySelector('output').textContent=fxValue(type,n,state[id]);const input=el.querySelector('input');input.value=norm(id);input.setAttribute('aria-valuetext',fxValue(type,n,state[id]))}}updateCompressorMeters()};
render();

window.enableFxEdition=()=>{
 if(document.body.classList.contains('fx-edition'))return;
 document.body.classList.add('fx-edition');document.title='RADICAL KRICKER FX';
 const word=$('.kricker-word');if(word)word.textContent='KRICKER FX';
 $('.model b').textContent='KRICKER FX';$('.model span').textContent='STEREO EFFECTS PROCESSOR';
 $('[data-workspace=fx]').click();
 const modal=document.createElement('dialog');modal.id='fx-mod-dialog';
 const close=document.createElement('button');close.textContent='CLOSE';close.onclick=()=>modal.close();
 const motion=$('#motion-page');motion.hidden=false;matrixDetails.hidden=false;modal.append(close,motion,matrixDetails);matrixDetails.open=true;
 for(const row of modal.querySelectorAll('.matrix-row'))for(const option of row.querySelector('[data-select$="Source"]').options)if([4,5,6,11,12].includes(+option.value))option.disabled=true;
 modal.addEventListener('close',()=>render());const renderFx=window.renderV2;window.renderV2=()=>{if(modal.open)beforeStudioRender();else renderFx()};
 window.fxModDialog=modal;document.body.append(modal);
 window.openPatternEditor=()=>{modal.showModal();$('#pattern-source').value='motion';$('#pattern-source').dispatchEvent(new Event('change'))};
};
