'use strict';
// The front panel, routing console and effects each keep their own workspace.
const synthPage=document.createElement('section');synthPage.id='synth-page';$('#fx-page').before(synthPage);
const synthActions=document.createElement('div');synthActions.className='synth-actions';synthActions.innerHTML='<div><small>RADICAL RECORDS / SOUND DESIGN SYSTEM</small><strong>THE SYNTH ENGINE</strong></div><div class="synth-anchors"><button data-jump="oscillators">OSC / FM</button><button data-jump="filter">FILTER</button><button data-jump="motion-page">MODULATION</button><button data-jump="matrix-details">MATRIX</button></div>';
synthActions.append($('#random-open'));synthPage.append(synthActions,$('.rack'));
const oscInline=document.createElement('div');oscInline.className='inline-osc-grid';for(const panel of all('#osc-page .osc-lab-grid>.v2-module').slice(0,2))oscInline.append(panel);$('.oscillators').append(oscInline);
const guide=$('#osc-page .table-guide');$('.filter').append(guide,$('.distortion'));
$('#osc-page').hidden=true;
$('#motion-page').hidden=false;$('#motion-page').className='synth-section';synthPage.append($('#motion-page'));
const matrixDetails=document.createElement('details');matrixDetails.id='matrix-details';matrixDetails.innerHTML='<summary>MODULATION MATRIX / 12 ROUTES + 4 MACROS</summary>';$('#matrix-page').hidden=false;$('#matrix-page').className='synth-section';matrixDetails.append($('#matrix-page'));synthPage.append(matrixDetails);
const baseDetails=document.createElement('details');baseDetails.className='base-details';baseDetails.innerHTML='<summary>CLASSIC BUS / FILTER · DELAY · REVERB · DRIVE</summary>';fxSound.hidden=false;baseDetails.append(fxSound);synthPage.append(baseDetails);
const randomButton=$('#random-open');const mainNav=$('.v2-tabs');mainNav.replaceChildren();
for(const [id,title] of [['synth','SYNTH'],['mixer','MIXER'],['fx','FX RACK'],['pito','MOTION LAB']]){
 const button=document.createElement('button');button.dataset.workspace=id;button.setAttribute('role','tab');
 button.setAttribute('aria-selected',String(id==='synth'));button.textContent=title;
 button.addEventListener('click',()=>{
  releaseKeys();window.abortPitoPreview?.();
  for(const key of ['synth','mixer','fx','pito']){
   const page=$('#'+key+'-page');if(page)page.hidden=key!==id;
  }
  document.body.dataset.activeWorkspace=id;
  for(const b of all('[data-workspace]'))b.setAttribute('aria-selected',String(b===button));
  window.placeWorkspaceControls?.(id);
  render();
 });
 mainNav.append(button);
}
document.body.dataset.activeWorkspace='synth';
const workLabel=document.createElement('span');workLabel.textContent='KRICKER 2 / NEWSTYLE SOUND LAB';mainNav.append(workLabel);
for(const button of all('[data-jump]'))button.addEventListener('click',()=>{const name=button.dataset.jump,target=name==='oscillators'?$('.oscillators'):name==='filter'?$('.filter'):$('#'+name);if(target.tagName==='DETAILS')target.open=true;target.scrollIntoView({behavior:'smooth',block:'start'})});
window.openPatternEditor=()=>{$('[data-workspace=synth]').click();$('#pattern-source').value='motion';$('#pattern-source').dispatchEvent(new Event('change'));$('#motion-page').scrollIntoView({behavior:'smooth',block:'start'})};
// Legacy/master controls stay available, while the primary FX surface is modular.
fxNav.remove();modularPage.hidden=false;const masterGlitch=document.createElement('details');masterGlitch.className='master-glitch-details';masterGlitch.innerHTML='<summary>MASTER GLITCH / FINAL PERFORMANCE GATE</summary>';$('#glitch-page').hidden=false;masterGlitch.append($('#glitch-page'));$('.modular-grid aside').append(masterGlitch);
const beforeStudioRender=window.renderV2;window.renderV2=()=>{if(!synthPage.hidden||$('#synth-editor')?.open)beforeStudioRender();else window.renderRack?.()};

const quickFx=document.createElement('details');quickFx.id='synth-quick-fx';
const quickFxSummary=document.createElement('summary');quickFxSummary.textContent='+ ADD FX';
const quickFxPicker=document.createElement('div');quickFxPicker.className='quick-fx-picker';
const quickFxSelect=document.createElement('select');quickFxSelect.setAttribute('aria-label','Effect to add');
for(const type of primaryEffectIds)quickFxSelect.add(new Option(effectMenuName(type),type));
const quickFxAdd=document.createElement('button');quickFxAdd.textContent='ADD TO RACK';
const quickFxMessage=document.createElement('span');quickFxMessage.setAttribute('role','status');
quickFxAdd.onclick=()=>{
 const type=+quickFxSelect.value;
 quickFxMessage.textContent=addRackEffect(type)?fxTypes[type].name+' añadido.':'Rack completo (8 módulos).';
};
const openRack=document.createElement('button');openRack.textContent='OPEN RACK';
openRack.onclick=()=>{quickFx.open=false;$('[data-workspace=fx]').click()};
quickFxPicker.append(quickFxSelect,quickFxAdd,openRack,quickFxMessage);
quickFx.append(quickFxSummary,quickFxPicker);synthActions.append(quickFx);

// Plot the eight original table frames as a stack. Update only when morph changes.
const oscillatorPlots=[];
let visibleSamples={revision:-1,slots:[]};
window.oscSampleRevision=()=>visibleSamples.revision;
window.receiveOscSamples=payload=>{
 if(!payload||payload.revision===visibleSamples.revision)return;
 visibleSamples=payload;oscillatorPlots.forEach(draw=>draw());
};
const tableFrameNames=['SINE','SAW','PULSE','TRIANGLE','HOLLOW','FORMANT','METAL','ALIEN'];
const harmonicGains=[h=>h===1?1:0,h=>1/h,h=>h%2?1/h:0,h=>h%2?(h%4===1?1:-1)/(h*h):0,h=>Math.cos(h*1.1)/h,h=>({1:.3,3:1,5:.7})[h]||0,h=>Math.sin(h*.7)/Math.sqrt(h),h=>({1:.4,2:1,7:.6})[h]||0];
const additions=[...Array.from({length:8},(_,step)=>h=>(h===1?.55:0)+Math.cos(h*(.67+.27*step))*Math.sin(h*(.41+.38*step))/h**(.45+.16*step)),...Array.from({length:8},(_,step)=>h=>{const d=h-(2+.6*step),width=.5+.09*step;return (h===1?.4:0)+Math.exp(-d*d/(2*width*width))*Math.sin(h*(.73+.16*step))})];
const extraFrames=[...Array.from({length:8},(_,step)=>h=>(h===1?.42:0)+Math.sin(h*2*Math.PI*(.17+step*.083))*Math.cos(h*.51)/Math.sqrt(h)),...Array.from({length:8},(_,step)=>h=>{const d=h-(2.2+.67*step);return (h===1?.35:0)+Math.exp(-d*d/2.5)*Math.cos(h*.49)+.25*Math.sin(h*(step+2)*.61)/h})];
const studioFrames=[...Array.from({length:8},(_,step)=>h=>{
 const d=h-(2.3+.68*step);return (h===1?.5:0)+(h%2===0?-.44:1)*Math.exp(-d*d/3.2);
}),...Array.from({length:8},(_,step)=>h=>{
 const spread=.12+.09*step;return (h===1?.5:0)+Math.cos(h*(1.9+spread))*(1-Math.cos(h*spread))/Math.sqrt(h);
})];
const tableBanks=['Radical Classic','Metal & Air','Formant & Pulse','Sync & Bite','Liquid Formants','Reed Spear','Prism Sync'];
const currentWaveBank=n=>state['wt'+n+'StudioBank']?4+state['wt'+n+'StudioBank']:
 state['wt'+n+'ExtraBank']?2+state['wt'+n+'ExtraBank']:state['wt'+n+'Bank'];
const tablePlots=[...harmonicGains,...additions,...extraFrames,...studioFrames].map(gain=>{
 const points=Array.from({length:128},(_,sample)=>{
  let value=0;for(let h=1;h<=8;++h)value+=gain(h)*Math.sin(2*Math.PI*h*sample/128);return value;
 });
 const peak=Math.max(...points.map(Math.abs));return points.map(v=>v/peak);
});
for(const oscillator of [1,2]){
 const panel=$('#osc'+oscillator+'-v2-knobs').parentElement;
 const display=document.createElement('canvas');display.width=520;display.height=100;display.className='wt-stack-view';
 display.setAttribute('aria-label','Oscillator '+oscillator+' waveform. Use the Table knob for keyboard editing.');
 const position='wt'+oscillator+'Pos',warp='wt'+oscillator+'Warp',classic='wave'+oscillator;
 const bankId='wt'+oscillator+'Bank',extraId='wt'+oscillator+'ExtraBank',enabled='wt'+oscillator;
 const sampleId='osc'+oscillator+'Sample',startId='osc'+oscillator+'Start',endId='osc'+oscillator+'End';
 const oscKnobs=$('#osc'+oscillator+'-v2-knobs');
 const oldEngine=panel.querySelector('[data-select='+enabled+']');
 const noiseId='fm'+oscillator+'Noise',colorId=noiseId+'ColorBank';
 const oldNoise=panel.querySelector('[data-select='+noiseId+']');
 const textureSelect=document.createElement('select');textureSelect.setAttribute('aria-label','FM noise '+oscillator);
 for(const [caption,choices,offset] of [['Classic',specs[noiseId].choices,0],
  ['Extended',specs[colorId].choices.split('|').slice(1).join('|'),6]]){
  const group=document.createElement('optgroup');group.label=caption;
  choices.split('|').forEach((name,i)=>group.append(new Option(name,offset+i)));
  textureSelect.append(group);
 }
 oldNoise.replaceWith(textureSelect);
 textureSelect.onchange=()=>batchParameters(()=>{
  const texture=+textureSelect.value;
  if(texture<6)discrete(noiseId,texture);
  discrete(colorId,Math.max(0,texture-5));
 });
 const engineSelect=document.createElement('select');engineSelect.setAttribute('aria-label','Oscillator '+oscillator+' source');
 for(const [index,name] of ['Wavetable','Sampler'].entries())engineSelect.add(new Option(name,index));
 oldEngine.replaceWith(engineSelect);
 engineSelect.onchange=()=>batchParameters(()=>{discrete(sampleId,+engineSelect.value);});
 const sampleControls=document.createElement('div');sampleControls.className='sample-transport';
 const sampleLoad=document.createElement('button');sampleLoad.type='button';sampleLoad.textContent='CARGAR';
 sampleLoad.setAttribute('aria-label','Load sample for oscillator '+oscillator);
 sampleLoad.onclick=()=>call('sample',oscillator-1);
 sampleControls.append(sampleLoad);
 const fullSample=document.createElement('button');fullSample.type='button';fullSample.textContent='100%';
 fullSample.title='Recuperar el rango completo';fullSample.setAttribute('aria-label','Restaurar recorte OSC '+oscillator);
 fullSample.onclick=()=>batchParameters(()=>{discrete(startId,0);discrete(endId,1)});sampleControls.append(fullSample);
 for(const [suffix,caption] of [['Loop','LOOP'],['Reverse','REV'],['SampleHq','STUDIO']]){
  const key='osc'+oscillator+suffix;
  const button=document.createElement('button');button.type='button';button.textContent=caption;button.dataset.sampleToggle=key;
  if(suffix==='SampleHq')button.title='Studio: interpolación cúbica y filtrado al subir el pitch';
  button.onclick=()=>discrete(key,state[key]>.5?0:1);sampleControls.append(button);
 }
 for(const [key,caption] of [[startId,'START'],[endId,'END'],['osc'+oscillator+'Root','ROOT']]){
  labels[key]=caption;makeKnob(key,oscKnobs);dirty.add(key);
 }
 const fadeId='osc'+oscillator+'LoopFade';
 labels[fadeId]='XFADE';makeKnob(fadeId,oscKnobs);dirty.add(fadeId);

 const oldBank=panel.querySelector('[data-select='+bankId+']');
 const bankSelect=document.createElement('select');bankSelect.setAttribute('aria-label','Oscillator '+oscillator+' wavetable bank');
 bankSelect.add(new Option('Wasp Classic',-1));
 tableBanks.forEach((name,index)=>bankSelect.add(new Option(name,index)));
 const bankField=oldBank.closest('label');
 const bankCaption=document.createElement('span');bankField.replaceChildren(bankCaption,oldBank);
 const bankRow=document.createElement('div');bankRow.className='bank-select-row';
 const bankStep=(direction,label)=>{
  const button=document.createElement('button');button.type='button';button.textContent=direction<0?'‹':'›';
  button.setAttribute('aria-label',label+' oscillator '+oscillator+' bank');
  button.onclick=()=>{
   bankSelect.selectedIndex=(bankSelect.selectedIndex+direction+bankSelect.options.length)%bankSelect.options.length;
   bankSelect.dispatchEvent(new Event('change'));
  };
  return button;
 };
 bankRow.append(bankStep(-1,'Previous'),bankSelect,bankStep(1,'Next'));
 oldBank.replaceWith(bankRow);bankField.append(sampleControls);
 bankSelect.onchange=()=>batchParameters(()=>{
  discrete('osc'+oscillator+'DrawOn',0);
  const bank=+bankSelect.value;
  if(bank>=0){
   if(bank<3)discrete(bankId,bank);
   discrete(extraId,bank<5?Math.max(0,bank-2):0);
   discrete('wt'+oscillator+'StudioBank',Math.max(0,bank-4));
  }
  discrete(enabled,bank>=0?1:0);
 });
 labels[warp]='WARP';makeKnob(warp,$('#osc'+oscillator+'-v2-knobs'));dirty.add(warp);
 display.setAttribute('aria-label','Oscillator '+oscillator+' waveform. Drag to select and shape it.');
 let drag=null,last='',sampleSlide=null;
 const move=event=>{
  const rect=display.getBoundingClientRect(),x=clamp((event.clientX-rect.left)/rect.width,0,1);
  const y=clamp((event.clientY-rect.top)/rect.height,0,1);
  batchParameters(()=>{
   if(sampleSlide){
    const delta=clamp(x-sampleSlide.x,-sampleSlide.start,1-sampleSlide.end);
    set(startId,sampleSlide.start+delta);set(endId,sampleSlide.end+delta);
   }else if(drag[0]===startId){set(startId,Math.min(x,state[endId]-.001));}
   else if(drag[0]===endId){set(endId,Math.max(x,state[startId]+.001));}
   else if(drag.includes(position)){set(position,x);if(!event.shiftKey)set(warp,1-2*y);}
   else{const wave=Math.min(3,Math.floor(4*x));set(classic,wave);if(wave===1)set('pw',1-y);}
  });
 };
 display.addEventListener('pointerdown',event=>{
  if(event.button!==0||document.body.classList.contains('patch-armed'))return;
  if(state['osc'+oscillator+'DrawOn']){window.openDrawnOsc?.(oscillator);return;}
  if(state[sampleId]){
   const rect=display.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width;
   if(event.shiftKey){
    sampleSlide={x,start:state[startId],end:state[endId]};drag=[startId,endId];
   }else drag=[Math.abs(x-state[startId])<=Math.abs(x-state[endId])?startId:endId];
  }else drag=state[enabled]?[position,warp]:[classic,'pw'];
  display.setPointerCapture(event.pointerId);
  for(const id of drag){editing.add(id);gesture(id,'begin');}move(event);
 });
 display.addEventListener('pointermove',event=>{if(drag)move(event)});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])display.addEventListener(event,()=>{
  if(drag)for(const id of drag){editing.delete(id);gesture(id,'end');}
  drag=null;sampleSlide=null;
 });
 const waveSurface=document.createElement('div');waveSurface.className='wave-surface';
 const framePicker=document.createElement('div');framePicker.className='wave-frame-picker';
 framePicker.setAttribute('aria-label','Selección de frame OSC '+oscillator);
 const frameButtons=Array.from({length:8},(_,index)=>{
  const button=document.createElement('button');button.type='button';
  button.textContent=String(index+1);
  button.setAttribute('aria-label','Frame '+(index+1)+' OSC '+oscillator);
  button.onclick=()=>discrete(position,index/7);
  framePicker.append(button);return button;
 });
 waveSurface.append(display,framePicker);panel.append(waveSurface);
 oscillatorPlots.push(()=>{
  textureSelect.value=state[colorId]?5+state[colorId]:state[noiseId];
  const table=state[enabled],frame=state[position]*7,bend=state[warp],bank=currentWaveBank(oscillator);
  const sampleMode=!!state[sampleId],asset=visibleSamples.slots[oscillator-1];
  const drawn=!sampleMode&&!!state['osc'+oscillator+'DrawOn'];
  const morphDrawn=drawn&&!!state['osc'+oscillator+'DrawBOn'];
  const points=drawn?Array.from({length:64},(_,i)=>{
   const a=state['osc'+oscillator+'DrawPoint'+i];
   return morphDrawn?a+(state['osc'+oscillator+'DrawB'+i]-a)*state[position]:a;
  }):[];
  const offset=bank*8,shape=state[classic],pw=.5-state.pw*.48;
  const key=[table,frame,shape,pw,bank,bend,sampleMode,drawn,points.join(),visibleSamples.revision,state[startId],state[endId],state[fadeId],state['osc'+oscillator+'Loop']].join();
  bankSelect.value=table?bank:-1;engineSelect.value=sampleMode?1:0;
  bankRow.hidden=sampleMode;sampleControls.hidden=!sampleMode;
  framePicker.hidden=sampleMode||drawn||!table;
  frameButtons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===Math.round(frame))));
  bankCaption.textContent=sampleMode?'SAMPLE CONTROLS':'TABLE BANK';
  const choices=panel.querySelector('.osc-classic-choices');
  if(choices)choices.hidden=sampleMode||drawn||!!table;
  for(const key of [startId,endId,'osc'+oscillator+'Root'])knobs.get(key).el.hidden=!sampleMode;
  knobs.get(fadeId).el.hidden=!sampleMode||!state['osc'+oscillator+'Loop'];
  knobs.get(position).el.hidden=sampleMode||(drawn?!morphDrawn:!table);
  knobs.get(warp).el.hidden=sampleMode||(!drawn&&!table);
  for(const button of sampleControls.querySelectorAll('[data-sample-toggle]')){
   const active=!!state[button.dataset.sampleToggle];
   button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
  }
  const gestureHint=panel.querySelector('.wave-gesture-hint');
  if(gestureHint)gestureHint.textContent=sampleMode?'SHIFT: MOVER CORTE':drawn?'PULSA PARA EDITAR': table?'X MORPH / Y WARP':'X WAVE / Y PULSE';
  if(key===last)return;last=key;
  const context=display.getContext('2d');const glass=context.createLinearGradient(0,0,0,100);
  glass.addColorStop(0,'#1b303e');glass.addColorStop(.24,'#0e1e2b');glass.addColorStop(1,'#0a1422');
  context.fillStyle=glass;context.fillRect(0,0,display.width,display.height);
  context.strokeStyle='#779ab427';context.beginPath();
  for(let i=1;i<8;i++){const x=i*display.width/8;context.moveTo(x,7);context.lineTo(x,79)}
  context.moveTo(8,48);context.lineTo(display.width-8,48);context.stroke();
  function path(points,height,offset,color,hero=false){
   context.beginPath();for(const [i,y] of points.entries()){const x=14+offset+i*(display.width-72)/(points.length-1);i?context.lineTo(x,height-y*22):context.moveTo(x,height-y*22)}if(hero){
    context.save();context.lineTo(display.width-58+offset,height);context.lineTo(14+offset,height);context.closePath();
    const fill=context.createLinearGradient(0,5,0,80);fill.addColorStop(0,color+'64');fill.addColorStop(1,color+'12');
    context.fillStyle=fill;context.fill();context.restore();
    context.beginPath();for(const [i,y] of points.entries()){const x=14+offset+i*(display.width-72)/(points.length-1);i?context.lineTo(x,height-y*22):context.moveTo(x,height-y*22)}
   }
   context.strokeStyle=color;context.lineWidth=hero?2:1;context.stroke();
  }
  if(sampleMode){
   const width=display.width,height=display.height;
   const start=state[startId]*width,end=state[endId]*width;
   context.fillStyle='#6bc7ed35';context.fillRect(start,0,Math.max(0,end-start),height);
   if(asset?.peaks?.length){
    context.fillStyle='#72d2e8';
    asset.peaks.forEach((value,i)=>{const x=i*width/asset.peaks.length,h=Math.min(.45,value*.42)*height;context.fillStyle=x>=start&&x<=end?'#83e3e3':'#697f925e';context.fillRect(x,height*.47-h,Math.max(1,width/asset.peaks.length-1),2*h)});
   }
   if(asset?.seconds&&state['osc'+oscillator+'Loop']){
    const fade=state[fadeId];
    if(fade>0){const pixels=Math.min((end-start)*.2,fade*.001/asset.seconds*width);context.fillStyle='#ffc17656';context.fillRect(end-pixels,0,pixels,height-16);}
   }
   const caption=asset?.name?asset.name.slice(0,24)+(asset.seconds?' · '+((state[endId]-state[startId])*asset.seconds).toFixed(2)+' s':''):'LOAD WAV / AIFF / FLAC';
   context.fillStyle='#d7ebf3';context.font='10px Consolas';context.fillText(caption,10,92);
   context.fillStyle='#57bdf4';context.fillRect(start,0,2,height);context.fillRect(Math.min(width-2,end),0,2,height);
  }else if(drawn){
   const warped=Array.from({length:128},(_,i)=>{
    const phase=i/128,index=(phase+.85*bend*phase*(1-phase))*64,base=Math.floor(index);
    return points[base]+(points[(base+1)%64]-points[base])*(index-base);
   });
   path(warped,48,0,'#83ecdc');
   context.fillStyle='#a5c3d6';context.font='11px Consolas';context.fillText('ONDA DIBUJADA',12,92);
  }else if(table){
   for(let i=7;i>=0;--i)path(tablePlots[offset+i],63-i*4,i*6,'#467f943f');
   const a=Math.floor(frame),b=Math.min(7,a+1),f=frame-a;
   const transformed=tablePlots[offset+a].map((_,i)=>{
    const t=i/128,warpPosition=(t+.85*bend*t*(1-t))*128;
    const lo=Math.floor(warpPosition),hi=(lo+1)%128,blend=warpPosition-lo;
    const sample=frame=>tablePlots[frame][lo]+(tablePlots[frame][hi]-tablePlots[frame][lo])*blend;
    const x=sample(offset+a);return x+(sample(offset+b)-x)*f;
   });
   path(transformed,63-frame*4,frame*6,oscillator===1?'#78ebc5':'#83c9ff',true);
   context.fillStyle='#a5c3d6';context.font='11px Consolas';context.fillText(bank===0?tableFrameNames[a]+(f>.03?' / '+tableFrameNames[b]:''):tableBanks[bank].toUpperCase()+' · '+(a+1),12,92);
  }else{
   path(Array.from({length:128},(_,i)=>wave(i/128,shape,pw)),46,0,'#83bdcb',true);
   context.fillStyle='#a5c3d6';context.font='11px Consolas';context.fillText(['SAW','PULSE','SINE','NOISE'][shape]+' · CLASSIC',12,92);
  }
 });
}
const synthRenderWithRack=window.renderV2;
window.renderV2=()=>{synthRenderWithRack();if(!synthPage.hidden)oscillatorPlots.forEach(draw=>draw())};
render();

// The Synth filter graph mirrors the two main controls and records host gestures.
const filterPlot=$('#response');filterPlot.classList.add('synth-filter-edit');
filterPlot.setAttribute('aria-label','Drag horizontally for cutoff and vertically for resonance. Keyboard controls are above.');
filterPlot.tabIndex=0;
let filterDrag=false;
const editSynthFilter=event=>{
 const rect=filterPlot.getBoundingClientRect();
 batchParameters(()=>{
  if(!event.altKey)set('cut',20*1000**clamp((event.clientX-rect.left)/rect.width,0,1));
  if(!event.shiftKey)set('res',clamp(1-(event.clientY-rect.top)/rect.height,0,1));
 });
};
filterPlot.addEventListener('pointerdown',event=>{
 if(event.button!==0)return;
 filterPlot.focus();
 filterPlot.setPointerCapture(event.pointerId);filterDrag=true;
 for(const id of ['cut','res']){editing.add(id);gesture(id,'begin')}
 editSynthFilter(event);
});
filterPlot.addEventListener('keydown',event=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
 event.preventDefault();event.stopPropagation();
 const amount=event.shiftKey?.01:.05;
 if(event.key==='ArrowLeft'||event.key==='ArrowRight')discrete('cut',state.cut*2**(amount*(event.key==='ArrowRight'?4:-4)));
 else discrete('res',state.res+amount*(event.key==='ArrowUp'?1:-1));
});
filterPlot.addEventListener('pointermove',event=>{if(filterDrag)editSynthFilter(event)});
for(const event of ['pointerup','pointercancel','lostpointercapture'])filterPlot.addEventListener(event,()=>{
 if(!filterDrag)return;filterDrag=false;
 for(const id of ['cut','res']){editing.delete(id);gesture(id,'end')}
});
