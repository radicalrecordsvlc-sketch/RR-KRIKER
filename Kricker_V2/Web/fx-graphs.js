'use strict';

// Frequency-response display at a nominal 48 kHz. Parameter edits go through
// the same begin/set/end path as the knobs so hosts can record automation.
const fxPlotTypes = new Set(Array.from({length:22}, (_,i)=>i+1));
const omega = hz => 2 * Math.PI * hz / 48000;
const plotFrequency = x => 20 * 1000 ** x;
const plotX = hz => Math.log(hz / 20) / Math.log(1000);
const dbY = db => .5 - db / 48;

function responseSection(kind, hz, q, gain = 0) {
 const w = omega(hz), c = Math.cos(w), alpha = Math.sin(w) / (2 * q);
 const A = 10 ** (gain / 40), root = 2 * Math.sqrt(A) * alpha;
 switch (kind) {
  case 'lp': return [(1-c)/2, 1-c, (1-c)/2, 1+alpha, -2*c, 1-alpha];
  case 'hp': return [(1+c)/2, -(1+c), (1+c)/2, 1+alpha, -2*c, 1-alpha];
  case 'bp': return [alpha, 0, -alpha, 1+alpha, -2*c, 1-alpha];
  case 'notch': return [1, -2*c, 1, 1+alpha, -2*c, 1-alpha];
  case 'bell': return [1+alpha*A, -2*c, 1-alpha*A, 1+alpha/A, -2*c, 1-alpha/A];
  case 'lowShelf': return [A*((A+1)-(A-1)*c+root), 2*A*((A-1)-(A+1)*c), A*((A+1)-(A-1)*c-root), (A+1)+(A-1)*c+root, -2*((A-1)+(A+1)*c), (A+1)+(A-1)*c-root];
  case 'highShelf': return [A*((A+1)+(A-1)*c+root), -2*A*((A-1)+(A+1)*c), A*((A+1)+(A-1)*c-root), (A+1)-(A-1)*c+root, 2*((A-1)-(A+1)*c), (A+1)-(A-1)*c-root];
 }
}

function responseDb(section, hz) {
 const w = omega(hz), c = Math.cos(w), s = Math.sin(w);
 const c2 = Math.cos(2*w), s2 = Math.sin(2*w);
 const [b0,b1,b2,a0,a1,a2] = section;
 return 20 * Math.log10(Math.max(1e-8, Math.hypot(b0+b1*c+b2*c2, b1*s+b2*s2) / Math.max(1e-8, Math.hypot(a0+a1*c+a2*c2, a1*s+a2*s2))));
}

const echoDivisions=[16,8,4,2,1.5,1,.75,.5,1/3,.25,1/6,.125];
const tailTime=x=>20.2*x*x*x;
const tailX=seconds=>Math.cbrt(seconds/20.2);
const echoTime=x=>.02*400**x;
const echoX=seconds=>Math.log(Math.max(.02,seconds)/.02)/Math.log(400);

function fxPlotModel(type,p,algorithm=0,bpm=140){
 const custom=type===19&&algorithm===4;
 if(type===11){
  const threshold=-36+30*p[0],ratio=1+19*p[1],knee=24*p[4],makeup=24*p[5];
  const transfer=input=>{
   const over=input-threshold,distance=over+knee*.5;
   const compressed=over<=-knee*.5?0:(1-1/ratio)*(knee>0&&over<knee*.5?distance*distance/(2*knee):over);
   return input-compressed+makeup;
  };
  const y=db=>(24-db)/72;
  const pivot=clamp(y(transfer(0)),0,1);
  return {shape:'dynamics',transfer,handles:[
   {label:'THRESHOLD '+threshold.toFixed(1)+' dB',x:(threshold+48)/48,y:clamp(y(transfer(threshold)),0,1),px:0,toX:x=>(48*x-12)/30},
   {label:'RATIO '+ratio.toFixed(1)+':1',x:.98,y:pivot,py:1,toY:y=>((0-threshold)/Math.max(.05,24-y*72-makeup-threshold)-1)/19},
   {label:'KNEE '+knee.toFixed(1)+' dB',x:.09,y:.8-p[4]*.55,py:4,toY:y=>(.8-y)/.55}
  ]};
 }
 if(type===2){
  const seconds=echoDivisions[Math.round(11*p[0])]*60/bpm;
  const right=seconds*(.5+p[3]);
  return {shape:'echo',seconds,right,feedback:p[1]*.85,handles:[
   {label:fxValue(2,0,p[0])+' · '+Math.round(p[1]*85)+'% FB',x:clamp(echoX(seconds),0,1),y:1-p[1]*.85,px:0,py:1,
    toX:x=>echoDivisions.reduce((best,value,i)=>Math.abs(echoX(value*60/bpm)-x)<Math.abs(echoX(echoDivisions[best]*60/bpm)-x)?i:best,0)/11,
    toY:y=>(1-y)/.85},
   {label:'RIGHT ×'+(.5+p[3]).toFixed(2),x:clamp(echoX(right),0,1),y:.16,px:3,toX:x=>echoTime(x)/seconds-.5}
  ]};
 }
 if(type===3){
  const decay=.2+19.8*p[0]**2,pre=.2*p[3],damp=p[1];
  return {shape:'reverb',decay,pre,damp,diffusion:p[7],handles:[
   {label:'PRE '+Math.round(pre*1000)+' ms',x:tailX(pre),y:.15,px:3,toX:x=>tailTime(x)/.2},
   {label:'DECAY '+decay.toFixed(2)+' s',x:tailX(pre+decay),y:.88,px:0,toX:x=>Math.sqrt(Math.max(0,(tailTime(x)-pre-.2)/19.8))},
   {label:'DAMP '+Math.round(damp*100)+'%',x:tailX(pre+decay*.38),y:.13+damp*.34,py:1,toY:y=>(y-.13)/.34},
   {label:'DIFFUSION',x:tailX(pre+decay*.65),y:.38+p[7]*.28,py:7,toY:y=>(y-.38)/.28}
  ]};
 }
 if(type>=20){
  const handles=[];
  if(type!==22)handles.push({label:'LOW CROSS',x:p[0],y:.5,px:0,toX:x=>x});
  if(type===21)handles.push({label:'HIGH CROSS',x:p[1],y:.25,px:1,toX:x=>x});
  if(type===22)for(let band=0;band<2;++band)handles.push({label:band===0?'MID':'SIDE',x:.25+band*.5,y:1-p[2+band],py:2+band,toY:y=>1-y});
  return {diagram:true,handles};
 }
 if (type === 13) {
  const bands = [
   {kind:'lowShelf', x:0, y:1, min:50, factor:30, q:.7071, name:'LOW'},
   {kind:'bell', x:2, y:3, min:200, factor:40, q:.2+p[4]*7.8, name:'MID'},
   {kind:'highShelf', x:5, y:6, min:1500, factor:12, q:.7071, name:'HIGH'}
  ];
  if(algorithm===1){bands[0].kind='bell';bands[2].kind='bell';}
  if(algorithm===2){bands[0].kind='hp';bands[2].kind='lp';}
  const colors=['#ffc094','#82efca','#8abdf7'];
  return {
   components:colors,
   sections:bands.map(b=>responseSection(b.kind,b.min*b.factor**p[b.x],b.q,(p[b.y]-.5)*36)),
   gain:(p[7]-.5)*24,
   handles:bands.map((b,i)=>{
    const cutoff=algorithm===2&&i!==1,frequency=b.min*b.factor**p[b.x];
    return {label:(cutoff?(i===0?'HP ':'LP '):b.name+' ')+Math.round(frequency)+' Hz',
     x:plotX(frequency),y:cutoff?dbY(-3):dbY((p[b.y]-.5)*36),px:b.x,py:b.y,color:colors[i],
     toX:x=>Math.log(plotFrequency(x)/b.min)/Math.log(b.factor),toY:cutoff?null:y=>.5+(.5-y)*48/36};
   })
  };
 }
 if (type === 1) {
  const cutoff=100*200**p[1], low=20*100**p[0], q=.7071+p[3]*10;
  const section=responseSection(['lp','hp','bp','notch'][Math.round(p[4]*3)],cutoff,q);
  return {
   sections:[responseSection('hp',low,.7071),section,...(p[5]>=.5?[section]:[])],
   gain:(p[7]-.5)*24,
   handles:[
    {label:'LOW CUT',x:plotX(low),y:.72,px:0,toX:x=>Math.log(plotFrequency(x)/20)/Math.log(100)},
    {label:'CUTOFF / Q',x:plotX(cutoff),y:.84-p[3]*.68,px:1,py:3,toX:x=>Math.log(plotFrequency(x)/100)/Math.log(200),toY:y=>(.84-y)/.68}
   ]
  };
 }
 const specialized = {
  4:{x:0,y:1},
  5:{x:0,y:1}, 6:{x:0,y:1}, 7:{x:3,y:1},
  8:{x:1,y:0,verticalStep:14}, 10:{x:1,y:2,step:11},
  12:{x:0,y:1}, 15:{x:0,y:1},
  16:{bands:true}, 17:{x:2,y:1}, 18:{x:1,y:0}, 19:custom?{x:3,y:1}:{x:0,y:2}
 }[type];
 if (specialized?.bands) {
  return {diagram:true,handles:['LOW','MID','HIGH'].map((label,band)=>({
   label:label+' / '+(p[band]*36).toFixed(1)+' dB',
   x:(band+.5)/3,y:1-p[band],py:band,toY:y=>1-y
  }))};
 }
 if (specialized) {
  const {x,y,step,verticalStep}=specialized;
  const grid=(value,steps)=>steps?Math.round(value*steps)/steps:value;
  return {diagram:true,handles:[{
   label:fxValue(type,x,p[x])+'  /  '+fxValue(type,y,p[y]),
   x:p[x],y:1-p[y],px:x,py:y,toX:value=>grid(value,step),toY:value=>grid(1-value,verticalStep)
  }]};
 }
 const pitch=type===9;
 const label=pitch?((p[0]-.5)*48).toFixed(1)+' st · '+fxValue(9,1,p[1]):Math.round((p[0]*2-1)**3*2000)+' Hz · '+fxValue(14,1,p[1]);
 return {handles:[{label,x:p[0],y:1-p[1],px:0,py:1,toX:x=>x,toY:y=>1-y}]};
}

function createFxPlot(bank,type) {
 const surface=document.createElement('canvas');
 surface.className='fx-parameter-graph';
 surface.width=530;surface.height=145;
 surface.setAttribute('aria-label',fxTypes[type].name+' parameter graph. Knobs provide keyboard controls.');
 const id=n=>'slot'+bank+'P'+(n+1);
 const values=()=>Array.from({length:8},(_,n)=>state[id(n)]);
 const pad=30;
 const schematic=document.createElement('canvas');
 schematic.width=400;schematic.height=115;
 const project=(x,y)=>[pad+x*(surface.width-2*pad),pad+y*(surface.height-2*pad)];
 const unproject=event=>{
  const rect=surface.getBoundingClientRect();
  return [clamp(((event.clientX-rect.left)*surface.width/rect.width-pad)/(surface.width-2*pad),0,1),
   clamp(((event.clientY-rect.top)*surface.height/rect.height-pad)/(surface.height-2*pad),0,1)];
 };
 let drag=null,lastKey='';
 const tempo=()=>window.krickerTempo||140;
 surface.drawParameters=()=>{
  const p=values(),algorithm=state['slot'+bank+'Algorithm'],key=p.join()+algorithm+(type===2?tempo():'');if(key===lastKey)return;lastKey=key;
  const chart=fxPlotModel(type,p,algorithm,tempo()),context=surface.getContext('2d');
  const accent=fxAccents[type],grid='#293b51';
  context.fillStyle='#0b1321';context.fillRect(0,0,surface.width,surface.height);
  context.font='12px Consolas';
  const gridLabel=(x,label)=>{
   const [px,top]=project(x,0),[,bottom]=project(x,1);
   context.strokeStyle=grid;context.beginPath();context.moveTo(px,top);context.lineTo(px,bottom);context.stroke();
   context.fillStyle='#9fb4ca';context.textAlign='center';context.fillText(label,px,bottom+17);
  };
  const trace=(points,color=accent,width=2)=>{
   context.beginPath();for(const [i,[x,y]] of points.entries()){const pt=project(x,clamp(y,0,1));i?context.lineTo(...pt):context.moveTo(...pt)}
   context.strokeStyle=color;context.lineWidth=width;context.stroke();context.lineWidth=1;
  };
  if(chart.shape==='dynamics'){
   for(let db=-48;db<=0;db+=12)gridLabel((db+48)/48,db+' dB');
   trace([[0,1],[1,1/3]],'#576f86',1);
   trace(Array.from({length:161},(_,n)=>[n/160,(24-chart.transfer(n*.3-48))/72]));
  } else if(chart.shape==='echo'){
   for(const time of [.025,.05,.1,.25,.5,1,2,4,8])gridLabel(echoX(time),time<1?Math.round(time*1000)+' ms':time+' s');
   for(const [side,time] of [[0,chart.seconds],[1,chart.right]])for(let repeat=1;repeat<=12&&time*repeat<=8;++repeat){
    const x=echoX(time*repeat)+(side?.003:-.003);
    trace([[x,1],[x,1-Math.pow(chart.feedback,repeat-1)*.84]],side?'#945fff':accent,side?3:2);
   }
  } else if(chart.shape==='reverb'){
   for(const seconds of [.025,.1,.25,.5,1,2,4,8,16,20])gridLabel(tailX(seconds),seconds<1?Math.round(seconds*1000)+' ms':seconds+' s');
   for(let high=0;high<=1;++high)trace(Array.from({length:201},(_,i)=>{
    const x=i/200,time=tailTime(x),phase=(time-chart.pre)/chart.decay;
    const rise=Math.min(1,Math.max(0,phase)*60/Math.max(.1,chart.diffusion));
    const y=1-rise*(1-Math.max(0,phase*(1+high*chart.damp*2.7)))*.84;
    return [x,y];
   }),high?'#6fcced':accent,high?1:2);
  } else if(chart.sections){
   for(const hz of [20,50,100,250,500,1000,2500,5000,10000,20000])gridLabel(plotX(hz),hz<1000?String(hz):hz/1000+'k');
   for(const db of [-24,-12,0,12,24]){
    const [left,y]=project(0,dbY(db)),[right]=project(1,dbY(db));context.strokeStyle=db===0?'#4d637a':grid;
    context.beginPath();context.moveTo(left,y);context.lineTo(right,y);context.stroke();
   }
   if(chart.components)chart.sections.forEach((section,index)=>trace(Array.from({length:121},(_,i)=>{
    const x=i/120;return [x,dbY(responseDb(section,plotFrequency(x)))];
   }),chart.components[index]+'8c',1));
   context.beginPath();
   for(let i=0;i<=320;i++){
    const hz=plotFrequency(i/320),db=chart.sections.reduce((sum,section)=>sum+responseDb(section,hz),chart.gain);
    const [x,y]=project(i/320,clamp(dbY(db),0,1));i?context.lineTo(x,y):context.moveTo(x,y);
   }
   context.lineWidth=2;context.strokeStyle=accent;context.stroke();context.lineWidth=1;
  } else if(chart.diagram) {
   const [x,y]=project(0,0),[right,bottom]=project(1,1);
   drawFxStaticPreview(schematic,bank,type);
   context.globalAlpha=.6;context.drawImage(schematic,x,y,right-x,bottom-y);context.globalAlpha=1;
  } else {
   for(let i=0;i<=8;i++){
    const x=i/8;gridLabel(x,type===9?String(x*48-24):String(Math.round((x*2-1)**3*2000)));
   }
   const [left,y]=project(0,.5),[right]=project(1,.5);context.strokeStyle=grid;
   context.beginPath();context.moveTo(left,y);context.lineTo(right,y);context.stroke();
  }
  for(const handle of chart.handles){
   const [x,y]=project(handle.x,handle.y);
   context.beginPath();context.arc(x,y,7,0,2*Math.PI);context.fillStyle=handle.color||accent;context.fill();
   context.textAlign='center';context.fillText(handle.label,clamp(x,68,surface.width-68),y-13);
  }
 };
 const move=event=>{
  if(!drag)return;
  const [x,y]=unproject(event);
  if(drag.toX){const value=type===9&&!event.shiftKey?Math.round(x*48)/48:drag.toX(x);set(id(drag.px),clamp(value,0,1));}
  if(drag.toY)set(id(drag.py),clamp(drag.toY(y),0,1));
 };
 surface.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;
  const [x,y]=unproject(event),handles=fxPlotModel(type,values(),state['slot'+bank+'Algorithm'],tempo()).handles;
  drag=handles.reduce((a,b)=>Math.hypot(a.x-x,(a.y-y)*.25)<Math.hypot(b.x-x,(b.y-y)*.25)?a:b);
  surface.setPointerCapture(event.pointerId);
  for(const param of [drag.px,drag.py])if(param!==undefined){editing.add(id(param));gesture(id(param),'begin')}
  move(event);
 });
 surface.addEventListener('pointermove',move);
 const finish=()=>{
  if(!drag)return;
  for(const param of [drag.px,drag.py])if(param!==undefined){editing.delete(id(param));gesture(id(param),'end')}
  drag=null;
 };
 for(const event of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(event,finish);
 return surface;
}
