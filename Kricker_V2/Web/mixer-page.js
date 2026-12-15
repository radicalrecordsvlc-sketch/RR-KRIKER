'use strict';
(()=>{
 const element=(tag,className='',content='')=>{
  const node=document.createElement(tag);node.className=className;
  if(content)node.textContent=content;return node;
 };
 const field=(caption,control)=>{
  const node=element('label','mixer-field');node.append(element('span','',caption),control);return node;
 };
 const updateControls=[],meters=[],filterDraws=[];
 const page=element('section','console-deck');page.id='mixer-page';page.hidden=true;
 const header=element('div','console-header');
 const heading=element('div');heading.append(element('h1','','Mixer'),element('p','','Rutea cada fuente a los filtros, el rack o la salida directa.'));
 const mode=element('button','console-mode','ACTIVAR MIXER');mode.type='button';
 mode.onclick=()=>discrete('mixerOn',state.mixerOn?0:1);
 const modeReadout=element('span','console-mode-readout');
 const view=element('button','console-mode','VISTA AVANZADA');view.type='button';
 page.classList.add('mixer-simple');
 view.setAttribute('aria-pressed','true');
 view.onclick=()=>{
  const simple=page.classList.toggle('mixer-simple');
  view.setAttribute('aria-pressed',String(simple));
  view.textContent=simple?'VISTA AVANZADA':'VISTA SIMPLE';
 };
 const modeArea=element('div','console-actions');modeArea.append(modeReadout,mode,view);
 header.append(heading,modeArea);page.append(header);
 const stripGrid=element('div','console-patchbay');
 const sources=element('div','console-bank console-sources');
 const filters=element('div','console-bank console-filters');
 const outputs=element('div','console-bank console-outputs');
 const section=(wrap,name)=>{const title=element('h2','console-group',name);wrap.append(title);return wrap;};
 stripGrid.append(section(sources,'FUENTES'),section(filters,'FILTROS'),section(outputs,'RETORNOS Y SALIDAS'));
 page.append(stripGrid);
 const lfoFoot=element('div','console-modulators');
 const lfoHost=element('div','console-lfo-host');
 const macroHost=element('div','console-macro-host');
 lfoFoot.append(lfoHost,macroHost);page.append(lfoFoot);
 $('#fx-page').before(page);

 let latestLevels=[];
 const dB=value=>value<.001?'−∞':(20*Math.log10(value)).toFixed(1);
 const dbPos=value=>clamp((20*Math.log10(Math.max(.001,value))+60)/66,0,1);
 function select(id,caption,aria=caption){
  const node=element('select');node.setAttribute('aria-label',aria);
  specs[id].choices.split('|').forEach((choice,index)=>node.add(new Option(choice,index)));
  node.onchange=()=>discrete(id,+node.value);
  updateControls.push(()=>{node.value=state[id]});
  return field(caption,node);
 }
 function knob(id,caption,target){
  labels[id]??=caption;
  makeKnob(id,target);dirty.add(id);
 }
 function toggle(id,caption,title){
  const button=element('button','mixer-toggle',caption);button.type='button';button.title=title;
  button.id=id;
  button.setAttribute('aria-label',title);
  button.onclick=()=>discrete(id,state[id]?0:1);
  updateControls.push(()=>button.setAttribute('aria-pressed',String(!!state[id])));
  return button;
 }
 function fader(id,channel,name){
  const wrapper=element('div','console-fader');
  const rail=element('div','fader-rail');
  const meter=element('div','channel-meter');meter.setAttribute('aria-hidden','true');
  const lanes=[element('i'),element('i')];
  for(const light of lanes){const track=element('span');track.append(light);meter.append(track);}
  const slider=element('input','fader-input');slider.type='range';slider.min='-60';
  slider.max=String(20*Math.log10(specs[id].max));slider.step='.1';
  slider.defaultValue='0';slider.setAttribute('aria-label',name+' volume');
  slider.addEventListener('pointerdown',()=>{editing.add(id);gesture(id,'begin')});
  slider.addEventListener('input',()=>{
   const gain=+slider.value<=-59.9?0:10**(+slider.value/20);
   if(editing.has(id))set(id,gain);else discrete(id,gain);
  });
  const finish=()=>{if(editing.delete(id))gesture(id,'end')};
  for(const event of ['pointerup','pointercancel','lostpointercapture','blur'])slider.addEventListener(event,finish);
  slider.ondblclick=()=>discrete(id,specs[id].def);
  const scale=element('div','fader-scale');
  for(const db of [0,-12,-30,-60]){
   const mark=element('span','',db===0?'0':String(db));
   mark.style.bottom=(100*(db+60)/(60+Number(slider.max)))+'%';scale.append(mark);
  }
  rail.append(scale,meter,slider);
  const readout=element('output','fader-level');wrapper.append(rail,readout);
  meters.push({channel,lanes});
  updateControls.push(()=>{
   const value=dB(state[id]);if(!editing.has(id))slider.value=value==='−∞'?'-60':value;
   slider.setAttribute('aria-valuetext',value+' dB');readout.textContent=value+' dB';
  });
  return wrapper;
 }
 function strip(name,color,kind){
  const card=element('article','console-strip '+kind);card.style.setProperty('--strip-color',color);
  card.setAttribute('aria-label',name);
  card.append(element('h3','strip-title',name));
  return card;
 }
 const sourceNames=['OSC 1','OSC 2','SUB','AUX OSC','NOISE'];
 const sourceKeys=['Osc1','Osc2','Sub','Aux','Noise'];
 sourceKeys.forEach((key,channel)=>{
  const name=sourceNames[channel],base='mix'+key;
  const card=strip(name,['#5fe9c0','#6cc8ff','#ecaa62','#c6a9ff','#e38ac5'][channel],'source-strip');
  card.append(select(base+'Route','RUTA',name+' routing'));
  const switches=element('div','strip-switches');
  switches.append(toggle(base+'Mute','M',name+' mute'),toggle(base+'Solo','S',name+' solo'));card.append(switches);
  const sends=element('div','strip-knobs strip-sends');
  knob(base+'SendA','A',sends);knob(base+'SendB','B',sends);card.append(sends);
  const extra=element('div','source-control');
  if(key==='Noise'){
   extra.append(select('mixNoiseModel','TEXTURA','Noise texture'));
  }else if(key==='Sub'||key==='Aux'){
   const activation=key==='Sub'?'sub':'extraLevel';
   knob(activation,key==='Sub'?'SUB':'OSC',extra);
  }else {
   const balance=element('input','split-range');balance.type='range';balance.min='0';balance.max='1';balance.step='.001';
   balance.setAttribute('aria-label',name+' filter split');
   balance.oninput=()=>discrete(base+'Split',+balance.value);
   extra.classList.add('source-split');extra.append(field('F1 ↔ F2',balance));
   updateControls.push(()=>{balance.value=state[base+'Split'];balance.disabled=state[base+'Route']!==6;});
  }
  card.append(extra,fader(base+'Level',channel,name));
  const pan=element('div','strip-knobs');knob(base+'Pan','PAN',pan);
  if(key==='Noise'){knob('mixNoiseColor','COLOR',pan);knob('mixNoisePitch','PITCH',pan);}
  card.append(pan);sources.append(card);
 });
 for(let i=1;i<=2;++i){
  const name='FILTER '+i,base='mixF'+i;
  const card=strip(name,i===1?'#7bacff':'#8bd2d4','filter-strip');
  card.append(select(base+'Route','SALIDA',name+' routing'));
  const top=element('div','filter-strip-top');top.append(toggle(base+'Mute','M',name+' mute'),select(i===1?'filter':'mixF2Mode','TIPO',name+' type'));
  card.append(top);
  const cut=i===1?'cut':'mixF2Cut',res=i===1?'res':'mixF2Res',type=i===1?'filter':'mixF2Mode';
  const plot=element('canvas','mixer-filter-plot');plot.width=280;plot.height=76;
  plot.setAttribute('aria-label',name+' cutoff and resonance. Drag to edit.');
  let editingFilter=false,last='';
  function move(event){
   const bounds=plot.getBoundingClientRect();
   batchParameters(()=>{
    set(cut,20*1000**clamp((event.clientX-bounds.left)/bounds.width,0,1));
    set(res,1-clamp((event.clientY-bounds.top)/bounds.height,0,1));
   });
  }
  plot.addEventListener('pointerdown',event=>{
   if(event.button!==0)return;
   plot.setPointerCapture(event.pointerId);editingFilter=true;
   for(const id of [cut,res]){editing.add(id);gesture(id,'begin')}
   move(event);
  });
  plot.addEventListener('pointermove',event=>{if(editingFilter)move(event)});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])plot.addEventListener(event,()=>{
   if(!editingFilter)return;
   editingFilter=false;for(const id of [cut,res]){editing.delete(id);gesture(id,'end')}
  });
  filterDraws.push(()=>{
   const key=[state[cut],state[res],state[type]].join();if(last===key)return;last=key;
   const ctx=plot.getContext('2d'),w=plot.width,h=plot.height;
   ctx.fillStyle='#0a1725';ctx.fillRect(0,0,w,h);
   ctx.strokeStyle='#6fb8ca22';
   for(let x=0;x<w;x+=w/8){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}
   const fc=state[cut],q=.5+Math.pow(state[res],2)*15,mode=state[type];
   ctx.beginPath();
   for(let x=0;x<=w;++x){
    const r=20*Math.pow(1000,x/w)/fc,r2=r*r;
    const norm=Math.sqrt((1-r2)**2+(r/q)**2);
    const [low,high,band,notch]=[1,r2,r/q,Math.abs(1-r2)].map(v=>v/norm);
    const mag=[low,low*notch,low*low,notch*notch,band*band,high*high][mode];
    const y=h*clamp(.34-Math.log10(Math.max(.002,mag))*.25,.05,.97);
    x?ctx.lineTo(x,y):ctx.moveTo(x,y);
   }
   ctx.lineWidth=2;ctx.strokeStyle=i===1?'#8ebcff':'#a2e8e4';ctx.stroke();
   const x=w*Math.log(state[cut]/20)/Math.log(1000),y=8+(h-16)*(1-state[res]);
   ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(x,y,5,0,2*Math.PI);ctx.fill();
  });
  card.append(plot);
  const shape=element('div','strip-knobs');knob(cut,'CUT',shape);knob(res,'RES',shape);
  knob(i===1?'filterInput':'mixF2Drive','DRIVE',shape);card.append(shape);
  const sends=element('div','strip-knobs strip-sends');knob(base+'SendA','A',sends);knob(base+'SendB','B',sends);knob(base+'Wet','MIX',sends);
  card.append(sends,fader(base+'Level',4+i,name));
  const pan=element('div','strip-knobs');knob(base+'Pan','PAN',pan);card.append(pan);filters.append(card);
 }
 for(const [index,name,key,gain,tint] of [[7,'BUS A','mixBusA','busALevel','#c2e58d'],[8,'BUS B','mixBusB','busBLevel','#e2bb86'],[9,'MAIN','mixMain','mixMainLevel','#6be8c7'],[10,'DIRECT','mixDirect','mixDirectLevel','#aab5e0']]){
  const card=strip(name,tint,'return-strip');
  const controls=element('div','return-controls');
  controls.append(toggle(key+'Mute','M',name+' mute'));
  if(index<9)controls.append(select(key+'Route','SALIDA',name+' output'));
  else controls.append(element('span','return-label',index===9?'RACK FX':'SALIDA LIMPIA'));
  card.append(controls,fader(gain,index,name));
  const pan=element('div','strip-knobs');knob(key+'Pan','PAN',pan);card.append(pan);outputs.append(card);
 }
 const summary=element('div','console-mod-summary');
 const balance=element('div','strip-knobs');
 knob('mix','OSC BAL',balance);
 const matrix=element('button','','MATRIZ');matrix.onclick=()=>window.openSynthEditor('matrix');
 const text=element('div'),routeTrace=element('output','console-route-trace');
 text.append(element('strong','','RUTA DE SEÑAL'),routeTrace);
 summary.append(text,balance,matrix);macroHost.append(summary);
 let stripFocus='';
 function followRoute(key,trail=[]){
  if(trail.includes(key))return trail;
  const name={mixOsc1:'OSC 1',mixOsc2:'OSC 2',mixSub:'SUB',mixAux:'AUX OSC',mixNoise:'NOISE',
   mixF1:'Filtro 1',mixF2:'Filtro 2',mixBusA:'Bus A',mixBusB:'Bus B',mixMain:'Main FX',mixDirect:'Directo'}[key];
  if(!name)return [];
  if(state[key+'Mute'])return [name,'Mute'];
  const out=state[key+'Route'],next=key==='mixBusA'||key==='mixBusB'?
   (out===0?'mixMain':'mixDirect'):key==='mixF1'||key==='mixF2'?
    ['mixMain','mixBusA','mixBusB','mixDirect','', 'mixF2'][out]:
    ['mixMain','mixBusA','mixBusB','mixDirect','mixF1','mixF2','', ''][out];
  if(key==='mixMain'||key==='mixDirect')return [name,'Salida'];
  if(out===6)return [name,'Filtros 1 + 2'];
  return [name,...(next?followRoute(next,[...trail,key]):['Sin salida'])];
 }
 const keys=['mixOsc1','mixOsc2','mixSub','mixAux','mixNoise','mixF1','mixF2','mixBusA','mixBusB','mixMain','mixDirect'];
 for(const [i,card] of [...stripGrid.querySelectorAll('.console-strip')].entries()){
  const focus=()=>{stripFocus=keys[i];updateTrace();};
  card.onpointerenter=focus;card.onfocusin=focus;
 }
 function updateTrace(){
  routeTrace.textContent=state.mixerOn?(stripFocus?followRoute(stripFocus).join(' → '):'Enfoca un canal para ver su destino'):'Ruteo clásico · edita una tira para activar el Mixer';
 }

 const stripNode=$('#synth-page .mod-strip'),stripAnchor=document.createComment('Kricker modulation sources');stripNode.before(stripAnchor);
 const pito=element('section','console-deck');pito.id='pito-page';pito.hidden=true;
 const lab=$('#pito-lab'),randomLink=element('button','lab-random');
 randomLink.type='button';randomLink.textContent='⚄ CONFIGURAR RANDOMIZE';randomLink.onclick=()=>$('#random-config').click();
 const roll=element('button','lab-random','GENERAR VARIACIÓN');
 roll.onclick=()=>$('#random-open').click();
 const studioRandom=element('div','pito-random-bar');studioRandom.append(randomLink,roll);
 pito.append(lab,studioRandom);$('#fx-page').after(pito);
 window.placeWorkspaceControls=name=>{
  if(name==='mixer')macroHost.append(stripNode);
  else stripAnchor.after(stripNode);
 };
 const activateOnEdit=event=>{
  if(!state.mixerOn&&event.target.closest('.console-strip'))discrete('mixerOn',1);
 };
 for(const name of ['wheel','change'])stripGrid.addEventListener(name,activateOnEdit);
 stripGrid.addEventListener('input',event=>{if(event.target.tagName!=='SELECT')activateOnEdit(event)});
 stripGrid.addEventListener('pointerdown',event=>{
  if(event.target.closest('canvas,button,[data-knob]'))activateOnEdit(event);
 });
 window.receiveMixerLevels=levels=>{
  if(!Array.isArray(levels))return;
  latestLevels=levels;
  if(!page.hidden)paintLevels();
 };
 function paintLevels(){
  for(const {channel,lanes} of meters)for(let i=0;i<2;++i){
   const value=latestLevels[channel]?.[i]||0;
   lanes[i].style.transform='scaleY('+dbPos(value)+')';
   lanes[i].classList.toggle('clip',value>=1);
  }
 }
 const previousRender=window.renderV2;
 window.renderV2=()=>{
  previousRender();
  if(page.hidden)return;
  mode.setAttribute('aria-pressed',String(!!state.mixerOn));
  mode.textContent=state.mixerOn?'MIXER ACTIVO':'ACTIVAR MIXER';
  modeReadout.textContent=state.mixerOn?'Filtro 1 / Filtro 2 · Main / A / B / Direct':'Ruteo clásico activo';
  for(const update of updateControls)update();
  for(const draw of filterDraws)draw();
  updateTrace();
  paintLevels();
 };
 render();
})();
