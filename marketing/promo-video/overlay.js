'use strict';
// Promo overlay: mocked JUCE backend driven by a virtual clock + cursor, camera, captions, intro and end card.
(function(){
 const x=new XMLHttpRequest();x.open('GET','/__promo.json',false);x.send();const D=JSON.parse(x.responseText);
 let T=0;const eOut=k=>1-Math.pow(1-Math.max(0,Math.min(1,k)),4),eIn=k=>Math.pow(Math.max(0,Math.min(1,k)),3);const ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
 // capture.cjs passes only kicksample starts. Quantize once, never integrate over earlier calls.
 const frameAt=t=>Math.round(t*D.fps);
 const progress=(t,start,end)=>clamp((t-start)/(end-start),0,1);
 const kicks=D.drums.map(frameAt);
 function kickEnv(t){
  const frame=frameAt(t),last=kicks.findLast(n=>n<=frame);
  return last==null?0:Math.pow(1-clamp((frame-last)/(.2*D.fps),0,1),2);
 }
 function beatAt(t){
  const [l,r,scope]=scopeAt(t),beat=Math.floor(t/D.beat);
  const peak=Math.min(1,Math.max(l,r)/.32);
  return {beat,bar:Math.floor(t/D.bar),phase:t/D.beat-beat,kick:kickEnv(t),peak,l,r,scope};
 }
 // Trigger even if Chromium requests no site icon until after the first capture.
 const icon=document.createElement('link');
 icon.rel='icon'; icon.href='/logo_emblem.png'; document.head.appendChild(icon);
 function valuesAt(t){let p=D.presetAt[0];for(const e of D.presetAt)if(e.t<=t)p=e;const v={...D.presets[p.index]};
  for(const r of D.ramps){if(r.t0<p.t||r.t0>t)continue;const k=r.t1>r.t0?Math.min(1,(t-r.t0)/(r.t1-r.t0)):1;v[r.id]=r.exp?r.from*Math.pow(r.to/r.from,k):r.from+(r.to-r.from)*k}return {v,patch:p.index}}
 const active=t=>D.notes.filter(n=>n.t<=t&&t<n.t+n.d);
 function snapshot(){const {v,patch}=valuesAt(T),m=D.meters[clamp(Math.round(T*D.fps),0,D.meters.length-1)]||[0,0,[]],a=active(T);
  return Object.assign({},v,{patch,tempo:60/D.beat,voices:Math.min(16,a.length),peak:Math.max(m[0],m[1]),peakL:m[0],peakR:m[1],scope:m[2],midiActivity:D.notes.filter(n=>n.t<=T).length})}
 const cb=new Map();
 window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;let r=true;
  if(p.name==='snapshot'||p.name==='preset')r=snapshot();else if(p.name==='licenseInfo'||p.name==='updateInfo')r={enabled:false};
  setTimeout(()=>cb.get('__juce__complete')?.({promiseId:p.resultId,result:r}),0)}}};
 const css=`#instrument,#instrument *{animation:none!important;transition:none!important}
 html,body{background:#050307!important;overflow:hidden}
 #stage{position:fixed;inset:0;perspective:1700px;perspective-origin:50% 45%;overflow:hidden;background:radial-gradient(ellipse 120% 60% at 50% 38%,#2a0912 0%,#12060a 40%,#050307 75%)}
 #bg{position:absolute;inset:-10%;pointer-events:none}
 #floor{position:absolute;left:-50%;right:-50%;top:58%;height:120%;transform-origin:50% 0;transform:rotateX(78deg);background:
   repeating-linear-gradient(90deg,rgba(255,31,58,.16) 0 2px,transparent 2px 120px),repeating-linear-gradient(0deg,rgba(255,31,58,.16) 0 2px,transparent 2px 120px),radial-gradient(ellipse at 50% 0,rgba(255,31,58,.35),transparent 60%);filter:blur(1px)}
 .beam{position:absolute;top:-20%;width:260px;height:150%;background:linear-gradient(180deg,rgba(255,40,70,.28),rgba(255,40,70,0) 75%);filter:blur(18px);mix-blend-mode:screen;transform-origin:50% 0}
 .bokeh{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(255,70,95,.55),rgba(255,70,95,0) 70%);mix-blend-mode:screen}
 #cam{position:absolute;inset:0;transform-origin:0 0;transform-style:preserve-3d;will-change:transform}
 #chassis{position:absolute;transform-style:preserve-3d;pointer-events:none}
 #chassis .back{position:absolute;inset:-6px;border-radius:18px;background:linear-gradient(135deg,#3a1018,#0d0609 40%,#1a0a0e);transform:translateZ(-46px);box-shadow:0 0 120px 30px rgba(255,31,58,.25),0 60px 120px rgba(0,0,0,.9)}
 #chassis .side{position:absolute;background:linear-gradient(90deg,#2b0c13,#0b0507);}
 #chassis .rim{position:absolute;inset:-3px;border-radius:14px;border:2px solid rgba(255,60,85,.55);box-shadow:0 0 24px rgba(255,31,58,.6),inset 0 0 18px rgba(255,31,58,.25);transform:translateZ(1px)}
 #sheen{position:absolute;pointer-events:none;mix-blend-mode:screen;transform:translateZ(2px);overflow:hidden;border-radius:12px}
 #sheen i{position:absolute;top:-20%;width:28%;height:140%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.10),rgba(255,210,220,.18),rgba(255,255,255,.08),transparent);transform:skewX(-18deg)}
 #instrument{-webkit-box-reflect:below 46px linear-gradient(transparent 62%,rgba(255,255,255,.16))}
 #ov{position:fixed;inset:0;pointer-events:none;z-index:9999;font-family:-apple-system,"Segoe UI",system-ui,"Helvetica Neue",Arial,sans-serif;overflow:hidden}
 #ov .vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.55))}
 #ov .flash{position:absolute;inset:0;background:#ff1f3a;mix-blend-mode:screen;opacity:0}
 #cursor{position:absolute;left:0;top:0;width:34px;height:34px;transform-origin:4px 3px;filter:drop-shadow(0 0 6px #ff1f3a) drop-shadow(0 3px 4px #000)}
 .ripple{position:absolute;width:20px;height:20px;margin:-10px 0 0 -10px;border:3px solid #ff2d48;border-radius:50%;opacity:0}
 #capbg{position:absolute;left:0;right:0;bottom:0;height:900px;background:linear-gradient(transparent,rgba(5,3,6,.82));opacity:0}
 #cap{position:absolute;left:80px;right:80px;bottom:430px;color:#fff;opacity:0}
 #cap .t{font-size:104px;font-weight:900;font-style:italic;letter-spacing:.02em;line-height:1;text-shadow:0 0 30px #ff1f3a88,0 6px 20px #000}
 #cap .s{margin-top:18px;font-size:36px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:#ffd5db;text-shadow:0 2px 10px #000}
 #cap .bar{height:6px;width:140px;background:#ff1f3a;margin-bottom:18px;box-shadow:0 0 18px #ff1f3a}
 .card{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,#2a0710,#07040a 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;opacity:0}
 .card .pre{font-size:34px;letter-spacing:.42em;text-align:center;line-height:1.8;padding:0 60px;font-weight:700;color:#ffb3bd}
 .card .logo{font-size:190px;text-align:center;font-weight:900;font-style:italic;letter-spacing:.01em;line-height:1;text-shadow:0 0 60px #ff1f3a,0 10px 30px #000}
 .card .logo b{color:#ff1f3a}
 .card img.em{width:150px;margin-bottom:26px;filter:drop-shadow(0 0 20px #ff1f3a88)}
 .card img.bn{width:520px;margin-top:30px;opacity:.95}
 .card .tag{font-size:30px;letter-spacing:.3em;text-align:center;font-weight:700;margin-top:22px;color:#ffd5db}
 .card .cta{margin-top:60px;font-size:52px;font-weight:900;padding:16px 40px;border:3px dashed #ff1f3a;border-radius:14px;background:#ff1f3a22;letter-spacing:.08em}
 .card .url{margin-top:18px;font-size:30px;letter-spacing:.1em;color:#fff;opacity:.85}
  #hdr{position:absolute;top:200px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:14px;color:#fff;opacity:0}
 #hdr img{width:96px;filter:drop-shadow(0 0 14px #ff1f3a99)}#hdr div{font-size:44px;font-weight:900;font-style:italic;letter-spacing:.04em;text-shadow:0 0 24px #ff1f3a88}#hdr div b{color:#ff1f3a}
 #hdr small{font-size:22px;letter-spacing:.45em;color:#ffb3bd;font-weight:700}
 .scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.025) 0 2px,transparent 2px 4px);mix-blend-mode:overlay}`;
 const cursorSvg='<svg id="cursor" viewBox="0 0 24 24"><path d="M3 2 L3 19 L7.6 14.8 L10.6 21.6 L13.6 20.3 L10.7 13.6 L17 13.6 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
 let beams=[],bokeh=[],sheenEl,insRect,ov,cam,cursorEl,capEl,intro,outro,flash,ripples=[],rects=new Map(),lastCap=-1;
 function rectOf(sel){if(!rects.has(sel)){const e=document.querySelector(sel);if(!e){rects.set(sel,null);return null}
   const prev=cam.style.transform;cam.style.transform='none';const r=e.getBoundingClientRect();cam.style.transform=prev;rects.set(sel,{x:r.left,y:r.top,w:r.width,h:r.height})}return rects.get(sel)}
 function camAt(t){const K=D.camera;let i=0;while(i<K.length-1&&K[i+1].t<=t)i++;const a=K[i],b=K[Math.min(i+1,K.length-1)];const k=b.t>a.t?ease(clamp((t-a.t)/(b.t-a.t),0,1)):0;
  const pt=f=>{if(!f.sel)return {x:innerWidth/2,y:innerHeight/2,z:f.zoom};const r=rectOf(f.sel);return r?{x:r.x+r.w/2,y:r.y+r.h/2,z:f.zoom}:{x:innerWidth/2,y:innerHeight/2,z:1}};
  const A=pt(a),B=pt(b);return {x:lerp(A.x,B.x,k),y:lerp(A.y,B.y,k),z:lerp(A.z,B.z,k)}}
 function camTransform(t){const c=camAt(t);
  const pump=kickEnv(t)*.011;
  const z=c.z*(1+pump),W=innerWidth,H=innerHeight;const tx=W/2-c.x*z,ty=H/2-c.y*z;
  // continuous orbit: wider angles on wide shots, gentle parallax when close
  const wide=clamp(1.7-c.z*.45,0.5,1);const ry=(Math.sin(t*.42)*18+Math.sin(t*.17+1)*7)*wide,rx=(12+Math.sin(t*.31+2)*6)*wide;return {z,tx,ty,rx,ry,cx:c.x,cy:c.y}}
 function elemPoint(sel,dx=.5,dy=.5){const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width*dx,y:r.top+r.height*dy}}
 function knobNorm(id,v){
  const spec=window.STING_SCHEMA.find(s=>s.id===id);
  if(id==='cut')return Math.log(v/spec.min)/Math.log(spec.max/spec.min);
  return Math.pow(clamp((v-spec.min)/(spec.max-spec.min),0,1),spec.skew);
 }
 function kfStart(k){if(k.sel===null||k.sel===undefined)return {x:k.x*innerWidth,y:k.y*innerHeight};return elemPoint(k.sel,k.dx??.5,k.dy??.5)}
 function kfEnd(k,t){if(!k.drag)return kfStart(k);const p=elemPoint(`[data-knob="${k.knob}"] canvas`);const z=camTransform(t).z;const u=clamp((t-k.t)/(k.t1-k.t),0,1);
  return {x:p.x+Math.sin(u*Math.PI)*6,y:p.y-(knobNorm(k.knob,valuesAt(t).v[k.knob])-knobNorm(k.knob,k.from))*Math.min(70*z,170)}}
 const K=D.cursor.map(k=>k.drag?{...k,sel:`[data-knob="${k.knob}"] canvas`}:k).sort((a,b)=>a.t-b.t);
 function cursorAt(t){let i=-1;for(let j=0;j<K.length;j++)if(K[j].t<=t)i=j;if(i<0)return kfStart(K[0]);const a=K[i],b=K[i+1];
  if(a.drag&&t<=a.t1)return kfEnd(a,t);const endA=a.drag?a.t1:a.t;const pa=a.drag?kfEnd(a,a.t1):kfStart(a);if(!b)return pa;
  const move=Math.min(.55,Math.max(.12,(b.t-endA)*.85)),start=b.t-move;if(t<start)return pa;const pb=kfStart(b);const k=ease(clamp((t-start)/move,0,1));
  const arc=Math.sin(k*Math.PI)*Math.min(60,Math.hypot(pb.x-pa.x,pb.y-pa.y)*.12);return {x:lerp(pa.x,pb.x,k),y:lerp(pa.y,pb.y,k)-arc}}
 async function build(){
  // Disable the periodic JUCE poll. Only the virtual clock may advance the UI.
  window.STING_VISIBILITY(false);
  window.ingest(snapshot());
  const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  const stage=document.createElement('div');stage.id='stage';stage.innerHTML='<div id="bg"><div id="floor"></div></div>';
  cam=document.createElement('div');cam.id='cam';while(document.body.firstChild)cam.appendChild(document.body.firstChild);stage.appendChild(cam);document.body.appendChild(stage);
  const bg=stage.querySelector('#bg');for(let i=0;i<5;i++){const b=document.createElement('div');b.className='beam';b.style.left=(8+i*21)+'%';bg.appendChild(b);beams.push(b)}
  let seed=11;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;for(let i=0;i<46;i++){const b=document.createElement('div');b.className='bokeh';const r=14+rnd()*70;Object.assign(b.style,{width:r+'px',height:r+'px'});bokeh.push({el:b,x:rnd(),y:rnd(),r,sp:.2+rnd()*.8,ph:rnd()*6.28,blur:rnd()*8});bg.appendChild(b)}
  const ins=document.getElementById('instrument').getBoundingClientRect();const ch=document.createElement('div');ch.id='chassis';Object.assign(ch.style,{left:ins.left+'px',top:ins.top+'px',width:ins.width+'px',height:ins.height+'px'});
  ch.innerHTML='<div class="back"></div><div class="rim"></div>';const DEP=46;
  for(const [st,tr] of [[{left:0,top:0,width:'100%',height:DEP+'px'},'rotateX(90deg)'],[{left:0,bottom:0,width:'100%',height:DEP+'px'},'rotateX(-90deg)'],[{left:0,top:0,width:DEP+'px',height:'100%'},'rotateY(-90deg)'],[{right:0,top:0,width:DEP+'px',height:'100%'},'rotateY(90deg)']]){
   const f=document.createElement('div');f.className='side';Object.assign(f.style,Object.fromEntries(Object.entries(st).map(([k,v])=>[k,typeof v==='number'?v+'px':v])));f.style.transformOrigin=st.top===0&&st.height===DEP+'px'?'50% 0':st.bottom===0?'50% 100%':st.left===0?'0 50%':'100% 50%';f.style.transform=tr;ch.appendChild(f)}
  cam.insertBefore(ch,cam.firstChild);sheenEl=document.createElement('div');sheenEl.id='sheen';Object.assign(sheenEl.style,{left:ins.left+'px',top:ins.top+'px',width:ins.width+'px',height:ins.height+'px'});sheenEl.innerHTML='<i></i>';cam.appendChild(sheenEl);
  insRect={x:ins.left,y:ins.top,w:ins.width,h:ins.height};
  ov=document.createElement('div');ov.id='ov';ov.innerHTML=`<div class="vig"></div><div id="hdr"><img src="logo_emblem.png"><div>RADICAL <b>KRICKER</b></div><small>NEWSTYLE VST3</small></div><div id="capbg"></div><div id="cap"><div class="bar"></div><div class="t"></div><div class="s"></div></div>
   <div class="card" id="intro"><div class="pre">RADICAL RECORDS<br>PRESENTA</div><div class="logo" style="display:none">RADICAL<br><b>KRICKER</b></div><div class="tag" style="display:none">NEWSTYLE VST3 SYNTHESIZER</div></div>
   <div class="card" id="outro"><img class="em" src="logo_emblem.png"><div class="logo" style="font-size:170px">RADICAL<br><b>KRICKER</b></div><div class="tag">VST3 · WINDOWS · MACOS</div><div class="cta">DEMO GRATIS 7 DÍAS</div><div class="url">payhip.com/b/RfxtX</div></div>
   <div class="flash"></div><div class="scan"></div>${cursorSvg}`;document.body.appendChild(ov);
  for(let i=0;i<6;i++){const r=document.createElement('div');r.className='ripple';ov.appendChild(r);ripples.push(r)}
  buildTunnel();buildMacro();
  cursorEl=ov.querySelector('#cursor');capEl=ov.querySelector('#cap');intro=ov.querySelector('#intro');outro=ov.querySelector('#outro');flash=ov.querySelector('.flash');
  for(const k of D.camera)if(k.sel)rectOf(k.sel);
  buildSig();sig.style.opacity=0;
  await Promise.all([...document.images].map(img=>img.decode()));
  window.__promoReady=true;
 }

 // ---- waveform tunnel (inside the oscilloscope during the drum fills)
 let tun,tunWorld,tunCore,tunFl,rings=[],streaks=[];const TR=640,TN=36,TSP=250,TDEPTH=TN*TSP,TSPEED=3400;
 function buildTunnel(){tun=document.createElement('div');tun.id='tun';
  tun.style.cssText='position:absolute;inset:0;perspective:900px;perspective-origin:50% 48%;opacity:0;overflow:hidden;background:radial-gradient(circle at 50% 48%,#3a0a14,#0a0306 55%,#030102 80%)';
  tunCore=document.createElement('div');tunCore.style.cssText='position:absolute;left:50%;top:48%;width:900px;height:900px;margin:-450px 0 0 -450px;border-radius:50%;background:radial-gradient(circle,#fff 0,#ffb3bd 6%,#ff1f3a 18%,rgba(255,31,58,.25) 40%,transparent 68%);mix-blend-mode:screen';
  tunWorld=document.createElement('div');tunWorld.style.cssText='position:absolute;left:50%;top:48%;transform-style:preserve-3d';
  const ns='http://www.w3.org/2000/svg';
  for(let i=0;i<TN;i++){const svg=document.createElementNS(ns,'svg');const S=TR*2.8;svg.setAttribute('width',S);svg.setAttribute('height',S);svg.setAttribute('viewBox',`${-S/2} ${-S/2} ${S} ${S}`);
   svg.style.cssText=`position:absolute;left:${-S/2}px;top:${-S/2}px;overflow:visible`;const pl=document.createElementNS(ns,'polyline');pl.setAttribute('fill','none');
   const hot=i%4===0;pl.setAttribute('stroke',hot?'#ffe0e5':'#ff1f3a');pl.setAttribute('stroke-width',hot?5:9);pl.setAttribute('stroke-linejoin','round');pl.style.filter=`drop-shadow(0 0 ${hot?8:12}px #ff1f3a) drop-shadow(0 0 3px #ff8a9a)`;
   svg.appendChild(pl);tunWorld.appendChild(svg);rings.push({svg,pl})}
  for(let i=0;i<70;i++){const d=document.createElement('div');const a=i*2.39996,r=TR*(1.05+((i*37)%40)/100);
   d.style.cssText=`position:absolute;width:6px;height:${90+(i*13)%120}px;left:${Math.cos(a)*r-3}px;top:${Math.sin(a)*r}px;background:linear-gradient(rgba(255,120,140,.9),transparent);border-radius:3px;transform-origin:3px 0`;
   tunWorld.appendChild(d);streaks.push({el:d,a,off:(i*331)%TDEPTH})}
  tunFl=document.createElement('div');tunFl.style.cssText='position:absolute;left:-300px;right:-300px;top:48%;height:8px;margin-top:-4px;background:radial-gradient(ellipse at center,#fff 0,rgba(255,150,165,.95) 8%,rgba(255,31,58,.5) 28%,transparent 62%);mix-blend-mode:screen';
  tun.appendChild(tunWorld);tun.appendChild(tunCore);tun.appendChild(tunFl);ov.insertBefore(tun,ov.firstChild)}
 function scopeAt(t){const m=D.meters[clamp(Math.round(t*D.fps),0,D.meters.length-1)];return m||[0,0,[]]}
 function updateTunnel(t){let w=null;for(const k of D.tunnels||[])if(t>=k.t0-0.05&&t<k.t1)w=k;const stage=document.getElementById('stage');
  if(!w){tun.style.opacity=0;if(!stage.dataset.pcb)stage.style.transform='';return 0}
  const u=t-w.t0,dur=w.t1-w.t0;const ein=ease(clamp(u/0.32,0,1)),eout=ease(clamp((u-(dur-0.22))/0.22,0,1));
  // dive: zoom the whole stage into the oscilloscope as it sits on screen right now, then burst back out
  const sc=document.getElementById('scope').getBoundingClientRect();stage.style.transformOrigin=`${sc.left+sc.width/2}px ${sc.top+sc.height/2}px`;
  stage.style.transform=`scale(${1+11*ein*ein*(1-eout)})`;
  const op=clamp((u-0.16)/0.16,0,1)*(1-eout);tun.style.opacity=op.toFixed(3);
  const travel=u*TSPEED;const pk=scopeAt(t);const peak=Math.max(pk[0],pk[1]);
  tunWorld.style.transform=`scale(${1+eout*1.8}) rotateZ(${u*24}deg)`;
  tunCore.style.opacity=Math.min(1,.45+peak*.9+eout).toFixed(2);tunCore.style.transform=`scale(${(.4+peak*.6+eout*3.5).toFixed(3)})`;tunFl.style.opacity=Math.min(1,.5+peak).toFixed(2);tunFl.style.transform=`scaleY(${(1+peak*2+eout*4).toFixed(2)})`;
  rings.forEach((r,i)=>{const pos=((i*TSP+travel)%TDEPTH+TDEPTH)%TDEPTH,z=-TDEPTH+pos+500;const age=(-z)/TSPEED;const sc=scopeAt(t-age*0.9)[2]||[];const n=sc.length||1;
   const pts=[];for(let a=0;a<=120;a++){const th=a/120*Math.PI*2;const v=sc.length?sc[Math.floor(a/120*(n-1))]:0;const jag=((a*7919+i*104729)%13)/13-.5;const rr=TR*(1+.5*v+.07*jag+.03*Math.sin(th*6+i));pts.push((Math.cos(th)*rr).toFixed(1)+','+(Math.sin(th)*rr).toFixed(1))}
   r.pl.setAttribute('points',pts.join(' '));const fade=clamp((z+TDEPTH)/1800,0,1)*clamp((420-z)/400,0,1);r.svg.style.opacity=fade.toFixed(3);
   r.svg.style.transform=`translateZ(${z.toFixed(1)}px) rotateZ(${i*7}deg)`});
  streaks.forEach(o=>{const pos=((o.off+travel*1.6)%TDEPTH+TDEPTH)%TDEPTH,z=-TDEPTH+pos+400;o.el.style.transform=`translateZ(${z.toFixed(1)}px) rotateZ(${(o.a*57.3+90).toFixed(1)}deg)`;o.el.style.opacity=(clamp((z+TDEPTH)/2000,0,1)*.8).toFixed(2)});
  return op}
 // ---- macro shot of a knob being turned: machined metal knob, knurled skirt, LED ring, engraved scale, LCD readout
 let mac,macKnobRot=[],macPointer,macLeds=[],macLabel,macVal,macMin,macMax,macTitle,macDust=[];const MR=230;
 function buildMacro(){mac=document.createElement('div');mac.id='mac';mac.style.cssText='position:absolute;inset:0;perspective:1300px;perspective-origin:50% 40%;opacity:0;overflow:hidden';
  let h=`<div class="mplate" style="position:absolute;left:50%;top:47%;width:0;height:0;transform-style:preserve-3d;transform:rotateX(52deg) rotateZ(-10deg)">`;
  // brushed metal panel with soft edges
  h+=`<div style="position:absolute;left:-760px;top:-760px;width:1520px;height:1520px;border-radius:50%;background:repeating-linear-gradient(90deg,rgba(255,255,255,.028) 0 1px,transparent 1px 3px),radial-gradient(circle at 46% 42%,#2c2427,#151013 45%,#080506 72%);-webkit-mask:radial-gradient(circle,#000 52%,transparent 71%)"></div>`;
  // engraved scale: 41 ticks
  for(let i=0;i<=40;i++){const a=-135+270*i/40,big=i%5===0;h+=`<div style="position:absolute;left:-2px;top:${-(MR+118)}px;width:${big?5:3}px;height:${big?36:20}px;margin-left:${big?-1:0}px;background:${big?'#e8dfe1':'#8d8386'};border-radius:2px;transform-origin:2px ${MR+118}px;transform:rotate(${a}deg);box-shadow:0 1px 0 rgba(0,0,0,.8)"></div>`}
  h+=`<div class="mmin" style="position:absolute;left:${-MR-150}px;top:${MR+70}px;font:800 30px Arial;color:#cfc5c8;letter-spacing:.08em"></div><div class="mmax" style="position:absolute;left:${MR+60}px;top:${MR+70}px;font:800 30px Arial;color:#cfc5c8;letter-spacing:.08em"></div>`;
  h+=`<div class="mtitle" style="position:absolute;left:-300px;width:600px;top:${-MR-230}px;text-align:center;font:900 italic 64px Arial;letter-spacing:.18em;color:#1a1416;text-shadow:0 2px 0 rgba(255,255,255,.12),0 -1px 0 rgba(0,0,0,.9)"></div>`;
  // screws
  for(const [x,y] of [[-520,-380],[520,-380],[-520,420],[520,420]])h+=`<div style="position:absolute;left:${x-22}px;top:${y-22}px;width:44px;height:44px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#8a8285,#2a2426 60%,#120e10);box-shadow:0 3px 6px #000,inset 0 0 0 2px #0b0809"><div style="position:absolute;left:8px;right:8px;top:20px;height:4px;background:#0b0809;transform:rotate(${x*.07}deg)"></div></div>`;
  // LED ring: 33 segments
  for(let i=0;i<33;i++){const a=-135+270*i/32;h+=`<div class="mled" style="position:absolute;left:-5px;top:${-(MR+62)}px;width:10px;height:26px;border-radius:5px;transform-origin:5px ${MR+62}px;transform:rotate(${a}deg)"></div>`}
  // contact shadow
  h+=`<div style="position:absolute;left:${-MR-40}px;top:${-MR-10}px;width:${2*MR+80}px;height:${2*MR+80}px;border-radius:50%;background:radial-gradient(circle,rgba(0,0,0,.85) 40%,transparent 70%);filter:blur(14px)"></div>`;
  // knurled skirt: stacked discs
  for(let i=0;i<40;i++){const z=i*3.2;h+=`<div class="mrot" style="position:absolute;left:${-MR}px;top:${-MR}px;width:${2*MR}px;height:${2*MR}px;border-radius:50%;transform:translateZ(${z}px);background:repeating-conic-gradient(#0f0d0e 0 1.1deg,#4a4447 1.1deg 1.7deg,#1c191a 1.7deg 2.4deg);filter:brightness(${(.35+i/58).toFixed(2)})"></div>`}
  // chamfer ring, cap with concentric brushing, pointer, fixed specular light
  h+=`<div style="position:absolute;left:${-MR}px;top:${-MR}px;width:${2*MR}px;height:${2*MR}px;border-radius:50%;transform:translateZ(130px);background:conic-gradient(from 200deg,#2a2628,#d9d2d4 40deg,#4a4547 90deg,#141213 180deg,#6b6567 250deg,#e9e3e5 300deg,#2a2628);box-shadow:0 0 28px rgba(255,31,58,.45)"></div>`;
  h+=`<div class="mrot" style="position:absolute;left:${-MR+20}px;top:${-MR+20}px;width:${2*MR-40}px;height:${2*MR-40}px;border-radius:50%;transform:translateZ(131px);background:repeating-radial-gradient(circle,#1d1a1b 0 1.5px,#272325 1.5px 3px),#1d1a1b;box-shadow:inset 0 0 30px rgba(0,0,0,.9)">
     <div class="mptr" style="position:absolute;left:50%;top:14px;width:16px;height:120px;margin-left:-8px;border-radius:8px;background:#0b0809;box-shadow:inset 0 2px 4px #000"><div style="position:absolute;left:4px;right:4px;top:4px;bottom:10px;border-radius:4px;background:#ff1f3a;box-shadow:0 0 16px #ff1f3a,0 0 4px #fff"></div></div>
     <div style="position:absolute;left:50%;top:50%;width:70px;height:70px;margin:-35px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#3a3537,#141213);box-shadow:inset 0 2px 6px rgba(0,0,0,.9),0 1px 0 rgba(255,255,255,.08)"></div></div>`;
  h+=`<div style="position:absolute;left:${-MR+20}px;top:${-MR+20}px;width:${2*MR-40}px;height:${2*MR-40}px;border-radius:50%;transform:translateZ(132px);background:conic-gradient(from 310deg,transparent,rgba(255,255,255,.16) 18deg,transparent 46deg,transparent 160deg,rgba(255,200,210,.10) 185deg,transparent 215deg)"></div>`;
  h+='</div>';
  // floating dust in front of the lens
  for(let i=0;i<34;i++)h+=`<div class="mdust" style="position:absolute;width:${3+(i*7)%9}px;height:${3+(i*7)%9}px;border-radius:50%;background:rgba(255,190,200,.55);filter:blur(${(i*3)%5}px)"></div>`;
  // LCD readout
  h+=`<div style="position:absolute;left:50%;top:1340px;transform:translateX(-50%);padding:18px 46px;border-radius:14px;background:linear-gradient(#170709,#0b0405);border:2px solid rgba(255,40,70,.6);box-shadow:0 0 40px rgba(255,31,58,.45),inset 0 0 30px rgba(255,31,58,.15);display:flex;gap:30px;align-items:baseline;white-space:nowrap">
     <span class="mlabel" style="font:900 italic 58px Arial;letter-spacing:.12em;color:#fff;text-shadow:0 0 18px #ff1f3a"></span><span class="mval" style="font:700 70px 'Courier New',monospace;color:#ff4a62;text-shadow:0 0 20px #ff1f3a"></span></div>`;
  mac.innerHTML=h;ov.insertBefore(mac,ov.firstChild.nextSibling);
  macKnobRot=[...mac.querySelectorAll('.mrot')];macLeds=[...mac.querySelectorAll('.mled')];macLabel=mac.querySelector('.mlabel');macVal=mac.querySelector('.mval');macMin=mac.querySelector('.mmin');macMax=mac.querySelector('.mmax');macTitle=mac.querySelector('.mtitle');macDust=[...mac.querySelectorAll('.mdust')]}
 const fmtVal=(id,v)=>id==='cut'?(v>=1000?(v/1000).toFixed(2)+' kHz':Math.round(v)+' Hz'):id==='drive'?v.toFixed(1)+' dB':v.toFixed(2);
 const normOf=(id,v)=>{const s=D.specs.find(s=>s.id===id);const k=clamp((v-s.min)/(s.max-s.min),0,1);return id==='cut'?Math.pow(k,.25):k};
 function updateMacro(t){let w=null;for(const k of D.macros||[])if(t>=k.t0-0.15&&t<k.t1+0.3)w=k;if(!w){mac.style.opacity=0;return 0}
  const a=Math.min(ease(clamp((t-(w.t0-0.15))/0.15,0,1)),ease(clamp((w.t1+0.3-t)/0.3,0,1)));mac.style.opacity=a.toFixed(3);
  cam.style.filter=`blur(${(9*a).toFixed(1)}px) brightness(${(1-.45*a).toFixed(2)})`;
  const v=valuesAt(t).v[w.knob],n=normOf(w.knob,v),ang=-135+270*n;const s=D.specs.find(s=>s.id===w.knob);
  macKnobRot.forEach(e=>{const base=e.style.transform.replace(/ ?rotate\([^)]*\)/,'');e.style.transform=base+` rotate(${ang.toFixed(2)}deg)`});
  macLeds.forEach((e,i)=>{const on=i/32<=n+1e-6;e.style.background=on?'#ff1f3a':'#2a0c11';e.style.boxShadow=on?'0 0 14px #ff1f3a,0 0 3px #fff':'inset 0 1px 2px #000'});
  macLabel.textContent=w.label;macVal.textContent=fmtVal(w.knob,v);macTitle.textContent=w.label;macMin.textContent=w.knob==='cut'?'20':String(s.min);macMax.textContent=w.knob==='cut'?'20k':String(s.max);
  mac.querySelector('.mplate').style.transform=`rotateX(${52+Math.sin(t*.7)*3}deg) rotateZ(${-10+Math.sin(t*.5)*4}deg) scale(${1+.06*a})`;
  macDust.forEach((d,i)=>{const x=(i*173%1080+Math.sin(t*.6+i)*30+t*12*(1+i%3))%1080,y=(i*311%1920-t*25*(1+i%2)+1920*4)%1920;d.style.left=x+'px';d.style.top=y+'px';d.style.opacity=(.25+.35*Math.sin(t*1.3+i)).toFixed(2)});
  // the cursor grabs the knob's rim and is dragged along with the pointer
  const r=Math.PI/180*(ang-90-10);const cx=540+Math.cos(r)*300,cy=860+Math.sin(r)*150;cursorEl.style.transform=`translate(${cx}px,${cy}px) scale(${(1+1.6*a).toFixed(2)})`;
  return a}
 const clicks=K.filter(k=>k.click).map(k=>k.t);
 // ---- intro (0 – bar 1.75): a light point charges with converging streaks, flash, glowing RR emblem with rays, the emblem shatters into red glass
 let in2=null,inCore,inFlareH,inStreaks=[],inSparks=[],inEmb,inRays,inRing,inTag,inShards=[];
 function buildIntro(){in2=document.createElement('div');in2.id='intro2';in2.style.cssText='position:absolute;inset:0;overflow:hidden;perspective:1000px;perspective-origin:50% 46%;background:radial-gradient(circle at 50% 46%,#1c0408,#050102 60%,#000 100%)';
  let h='';for(let i=0;i<90;i++){const a=i*2.39996;h+=`<div class="ist" style="position:absolute;left:540px;top:883px;width:${2+(i%3)}px;height:${120+(i*37)%260}px;margin-left:-1px;transform-origin:50% 0;background:linear-gradient(rgba(255,90,110,0),rgba(255,120,140,.95));border-radius:2px"></div>`}
  for(let i=0;i<70;i++)h+=`<div class="isp" style="position:absolute;left:0;top:0;width:${3+(i%4)}px;height:${3+(i%4)}px;border-radius:50%;background:#ffd6dc;box-shadow:0 0 8px #ff1f3a"></div>`;
  h+=`<div class="irays" style="position:absolute;left:50%;top:46%;width:2400px;height:2400px;margin:-1200px;border-radius:50%;background:repeating-conic-gradient(from 0deg,rgba(255,40,70,.32) 0 3deg,transparent 3deg 11deg,rgba(255,70,95,.18) 11deg 13deg,transparent 13deg 22deg);-webkit-mask:radial-gradient(circle,#000 5%,rgba(0,0,0,.6) 25%,transparent 60%);mix-blend-mode:screen"></div>`;
  h+=`<div class="iring" style="position:absolute;left:50%;top:46%;width:760px;height:760px;margin:-380px;border-radius:50%;border:6px solid rgba(255,60,85,.9);box-shadow:0 0 50px #ff1f3a,inset 0 0 40px rgba(255,31,58,.6)"></div>`;
  h+=`<img class="iemb" src="logo_emblem.png" style="position:absolute;left:50%;top:46%;width:640px;transform:translate(-50%,-50%);filter:brightness(1.6) saturate(1.2) drop-shadow(0 0 30px #ff1f3a) drop-shadow(0 0 80px #ff1f3a)">`;
  h+=`<div class="icore" style="position:absolute;left:50%;top:46%;width:900px;height:900px;margin:-450px;border-radius:50%;background:radial-gradient(circle,#fff 0,#ffc2cb 4%,#ff2a45 12%,rgba(255,31,58,.35) 30%,transparent 62%);mix-blend-mode:screen"></div>`;
  h+=`<div class="iflh" style="position:absolute;left:-300px;right:-300px;top:46%;height:8px;margin-top:-4px;background:radial-gradient(ellipse at center,#fff 0,rgba(255,150,165,.95) 8%,rgba(255,31,58,.55) 28%,transparent 62%);mix-blend-mode:screen"></div>`;
  h+=`<div class="itag" style="position:absolute;left:0;right:0;top:1330px;text-align:center;font:800 34px Arial;letter-spacing:.5em;color:#ffd5db;text-shadow:0 0 20px #ff1f3a">RADICAL RECORDS<br><span style="font-size:26px;letter-spacing:.8em;color:#ff8a9a">PRESENTA</span></div>`;
  // shards: the emblem cut into jittered triangles + extra red glass pieces
  const E={x:540-320,y:883-265,w:640,h:530};let seed=19;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const G=8,P=[];
  for(let j=0;j<=G;j++)for(let i=0;i<=G;i++)P.push([i/G*100+(i%G&&i?(rnd()-.5)*9:0),j/G*100+(j%G&&j?(rnd()-.5)*9:0)]);
  const tris=[];for(let j=0;j<G;j++)for(let i=0;i<G;i++){const a=P[j*(G+1)+i],b=P[j*(G+1)+i+1],c=P[(j+1)*(G+1)+i],d=P[(j+1)*(G+1)+i+1];tris.push([a,b,d],[a,d,c])}
  tris.forEach((tr,k)=>{const cx=(tr[0][0]+tr[1][0]+tr[2][0])/3,cy=(tr[0][1]+tr[1][1]+tr[2][1])/3;
   h+=`<div class="ish" data-k="${k}" style="position:absolute;left:${E.x}px;top:${E.y}px;width:${E.w}px;height:${E.h}px;transform-origin:${cx}% ${cy}%;clip-path:polygon(${tr.map(p=>p[0].toFixed(1)+'% '+p[1].toFixed(1)+'%').join(',')});background:url(logo_emblem.png) center/contain no-repeat,radial-gradient(circle at ${cx}% ${cy}%,rgba(255,60,85,.55),rgba(120,0,15,.35));filter:brightness(1.5) drop-shadow(0 0 6px #ff1f3a);opacity:0"></div>`;
   inShards.push({cx:(cx-50)/100*E.w,cy:(cy-50)/100*E.h,vz:500+rnd()*1500,rx:(rnd()-.5)*720,ry:(rnd()-.5)*720,rz:(rnd()-.5)*360,sp:.7+rnd()*.8})});
  for(let k=0;k<70;k++){const s2=40+rnd()*90;h+=`<div class="ish" style="position:absolute;left:${540-s2/2}px;top:${883-s2/2}px;width:${s2}px;height:${s2}px;clip-path:polygon(${(rnd()*30).toFixed(0)}% 0,100% ${(rnd()*60).toFixed(0)}%,${(rnd()*60).toFixed(0)}% 100%);background:linear-gradient(${(rnd()*360).toFixed(0)}deg,#ffb3bd,#ff1f3a 40%,#5a0010);box-shadow:0 0 20px #ff1f3a;opacity:0"></div>`;
   const a=rnd()*Math.PI*2,r=rnd()*260;inShards.push({cx:Math.cos(a)*r,cy:Math.sin(a)*r,vz:700+rnd()*1600,rx:(rnd()-.5)*900,ry:(rnd()-.5)*900,rz:(rnd()-.5)*500,sp:.9+rnd()*1.1})}
  in2.innerHTML=h;ov.insertBefore(in2,flash);
  inStreaks=[...in2.querySelectorAll('.ist')];inSparks=[...in2.querySelectorAll('.isp')];inEmb=in2.querySelector('.iemb');inRays=in2.querySelector('.irays');inRing=in2.querySelector('.iring');inCore=in2.querySelector('.icore');inFlareH=in2.querySelector('.iflh');inTag=in2.querySelector('.itag');
  const els=[...in2.querySelectorAll('.ish')];inShards.forEach((o,i)=>o.el=els[i])}
 function updateIntro(t){const b=D.bar,tEnd=b*1.76;if(t>=tEnd+.05){if(in2)in2.style.opacity=0;return 0}if(!in2)buildIntro();
  const T1=.95,T2=2.15;in2.style.opacity=(1-clamp((t-(tEnd-.1))/.12,0,1)).toFixed(3);
  // charge: streaks fly into the centre, the point grows
  const ch=clamp(t/T1,0,1);inStreaks.forEach((e,i)=>{const a=i*2.39996,sp=.9+(i%5)*.25,ph=((t*sp*1.4+i*.137)%1);const r=1100*(1-ph)+30;e.style.transform=`rotate(${(a*57.3).toFixed(1)}deg) translateY(${r.toFixed(0)}px)`;e.style.opacity=(t<T1?ch*(.35+.65*ph):Math.max(0,1-(t-T1)/.25)).toFixed(2)});
  inSparks.forEach((e,i)=>{const a=i*2.4+.3,v=60+(i*53)%240,tt=t+i*.11;const r=(tt*v)%700;e.style.left=(540+Math.cos(a)*r).toFixed(0)+'px';e.style.top=(883+Math.sin(a)*r*.9).toFixed(0)+'px';e.style.opacity=(t<T2?(.3+.7*Math.sin(tt*3+i))*.8:0).toFixed(2)});
  const pulse=t<T1?(.12+.5*ch*ch+.08*Math.sin(t*40)):t<T2?.55+.12*Math.sin((t-T1)*9):Math.max(0,.9-(t-T2)*2.2);
  inCore.style.transform=`scale(${(t<T1?.12+.45*ch*ch:pulse*1.1).toFixed(3)})`;inCore.style.opacity=Math.min(1,pulse+.2).toFixed(2);
  inFlareH.style.opacity=Math.min(1,pulse*1.3).toFixed(2);inFlareH.style.transform=`scaleY(${(1+pulse*2).toFixed(2)})`;
  // emblem reveal and hold
  const on=t>=T1&&t<T2;const ka=clamp((t-T1)/.12,0,1);inEmb.style.opacity=on?ka:0;inEmb.style.transform=`translate(-50%,-50%) scale(${(on?1.35-.3*ease(clamp((t-T1)/.25,0,1))+.04*(t-T1):1).toFixed(3)})`;
  inRays.style.opacity=on?(.85*ka).toFixed(2):(t>=T2?Math.max(0,.85-(t-T2)*3).toFixed(2):0);inRays.style.transform=`rotate(${(t*14).toFixed(1)}deg) scale(${(1+.05*Math.sin(t*5)).toFixed(3)})`;
  inRing.style.opacity=on?ka:0;inRing.style.transform=`scale(${(on?1+.03*Math.sin((t-T1)*8)+.1*(1-ka):1).toFixed(3)}) rotate(${(t*20).toFixed(1)}deg)`;
  inTag.style.opacity=on?clamp((t-T1-.35)/.3,0,1).toFixed(2):0;
  // shatter
  const st=t-T2;inShards.forEach(o=>{if(st<0){o.el.style.opacity=0;return}const k=st*o.sp;o.el.style.opacity=Math.max(0,1-st/.62).toFixed(2);
   o.el.style.transform=`translate3d(${(o.cx*k*3.2).toFixed(1)}px,${(o.cy*k*3.2+260*k*k).toFixed(1)}px,${(o.vz*k).toFixed(1)}px) rotateX(${(o.rx*k).toFixed(1)}deg) rotateY(${(o.ry*k).toFixed(1)}deg) rotateZ(${(o.rz*k).toFixed(1)}deg)`});
  // flashes: ignition and final white-out
  let f=0;if(t>=T1-.03&&t<T1+.25)f=Math.max(f,1-(t-T1+.03)/.28);if(st>=0&&st<.12)f=Math.max(f,.7*(1-st/.12));const fe=tEnd-.12;if(t>=fe-.06&&t<fe+.2)f=Math.max(f,1-Math.abs(t-fe)/.2);
  return f}

 // ---- 1 · exploded view: the module panels fly in on separate layers and snap together (intro -> first section)
 let exp=null,expLayers=[];
 function buildExplode(){const L=window.__shots;exp=document.createElement('div');exp.id='exp';exp.style.cssText='position:absolute;inset:0;perspective:1500px;perspective-origin:50% 45%;opacity:0;overflow:hidden';
  const x0=Math.min(...L.map(l=>l.x)),y0=Math.min(...L.map(l=>l.y)),x1=Math.max(...L.map(l=>l.x+l.w)),y1=Math.max(...L.map(l=>l.y+l.h));
  const w=document.createElement('div');w.className='ew';w.style.cssText=`position:absolute;left:0;top:0;width:100%;height:100%;transform-style:preserve-3d;transform-origin:${(x0+x1)/2}px ${(y0+y1)/2}px`;
  const pcb=document.createElement('div');pcb.style.cssText=`position:absolute;left:${x0-20}px;top:${y0-20}px;width:${x1-x0+40}px;height:${y1-y0+40}px;border-radius:18px;background:repeating-linear-gradient(90deg,rgba(255,40,70,.3) 0 2px,transparent 2px 44px),repeating-linear-gradient(0deg,rgba(255,40,70,.22) 0 2px,transparent 2px 36px),linear-gradient(135deg,#240810,#080304);box-shadow:0 0 120px rgba(255,31,58,.55),0 80px 140px #000`;
  w.appendChild(pcb);expLayers.push({el:pcb,z:-260,dx:0,dy:0,base:-30});
  L.forEach((l,i)=>{const im=document.createElement('img');im.src=l.src;im.style.cssText=`position:absolute;left:${l.x}px;top:${l.y}px;width:${l.w}px;height:${l.h}px;border-radius:10px;box-shadow:0 0 30px rgba(255,31,58,.55),0 30px 50px rgba(0,0,0,.85);outline:2px solid rgba(255,80,100,.7)`;
   w.appendChild(im);const a=i*2.1;expLayers.push({el:im,z:140+(i%4)*120+i*25,dx:Math.cos(a)*160,dy:Math.sin(a)*120,base:0})});
  exp.appendChild(w);ov.insertBefore(exp,ov.firstChild)}
 function updateExplode(t){const b=D.bar,t0=b*1.72,t1=b*2.62;if(t<t0||t>=t1||!window.__shots){if(exp)exp.style.opacity=0;return 0}
  if(!exp)buildExplode();const k=(t-t0)/(t1-t0),e=ease(clamp(k/.8,0,1));
  exp.querySelector('.ew').style.transform=`translateZ(${(-350*(1-e)).toFixed(1)}px) rotateX(${(56*(1-e)).toFixed(2)}deg) rotateZ(${(-26*(1-e)).toFixed(2)}deg) rotateY(${(10*(1-e)).toFixed(2)}deg)`;
  expLayers.forEach(L=>{L.el.style.transform=`translate3d(${(L.dx*(1-e)).toFixed(1)}px,${(L.dy*(1-e)).toFixed(1)}px,${(L.base+L.z*(1-e)).toFixed(1)}px)`});
  const op=clamp(k/.08,0,1)*(1-clamp((k-.86)/.14,0,1));exp.style.opacity=op.toFixed(3);return op}
 // ---- 2 · circuit board: the camera dives through the panel into the PCB, a pulse runs to the next module's chip
 const pcbChips=[['OSC 1',600,900],['OSC 2',1500,900],['FILTER',1050,1500],['LFO',1800,1500],['AMP',600,2100],['DIST',1500,2100]];
 const pcbRoutes={FILTER:'M600 1010 L600 1250 L1050 1250 L1050 1390',DIST:'M600 1010 L600 1250 L1050 1250 L1050 1390 M1050 1610 L1050 1800 L1500 1800 L1500 1990'};
 let pcb=null,pcbPlane,pcbLive,pcbHead,pcbChipEls={};
 function buildPcb(){pcb=document.createElement('div');pcb.id='pcb';pcb.style.cssText='position:absolute;inset:0;perspective:1200px;perspective-origin:50% 35%;opacity:0;overflow:hidden;background:radial-gradient(ellipse at 50% 30%,#2a0710,#050204 75%)';
  let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  let svg='<svg width="2400" height="3200" viewBox="0 0 2400 3200" xmlns="http://www.w3.org/2000/svg"><defs><filter id="pg"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="2400" height="3200" fill="#12050a"/>';
  svg+='<g opacity=".9">';for(let i=0;i<190;i++){let x=Math.round(rnd()*24)*100,y=Math.round(rnd()*32)*100;let d=`M${x} ${y}`;for(let k=0;k<4;k++){if(rnd()<.5)x+=Math.round((rnd()-.5)*8)*50;else y+=Math.round((rnd()-.5)*8)*50;d+=` L${x} ${y}`}
   svg+=`<path d="${d}" stroke="#5a1420" stroke-width="7" fill="none"/><circle cx="${x}" cy="${y}" r="11" fill="#2a0a10" stroke="#8a2a36" stroke-width="4"/>`}svg+='</g>';
  for(let i=0;i<40;i++){const x=Math.round(rnd()*2300),y=Math.round(rnd()*3100);svg+=`<rect x="${x}" y="${y}" width="46" height="18" rx="3" fill="#2b2326"/><rect x="${x}" y="${y}" width="9" height="18" fill="#b8a0a4"/><rect x="${x+37}" y="${y}" width="9" height="18" fill="#b8a0a4"/>`}
  svg+='<path class="plive" d="" stroke="#ff1f3a" stroke-width="16" fill="none" filter="url(#pg)" stroke-linecap="round"/>';
  for(const [l,x,y] of pcbChips){svg+=`<g class="chip" data-l="${l}"><rect class="cb" x="${x-180}" y="${y-110}" width="360" height="220" rx="12" fill="#0c0507" stroke="#5a1a24" stroke-width="6"/>`;
   for(let k=0;k<8;k++)svg+=`<rect x="${x-160+k*44}" y="${y-140}" width="18" height="30" fill="#b8a0a4"/><rect x="${x-160+k*44}" y="${y+110}" width="18" height="30" fill="#b8a0a4"/>`;
   svg+=`<text class="ct" x="${x}" y="${y+22}" font-family="Arial Black,Arial" font-weight="900" font-size="64" fill="#d8c0c4" text-anchor="middle">${l}</text><text x="${x}" y="${y+70}" font-family="Arial" font-size="26" fill="#8a6a70" text-anchor="middle">RR-KRK ${100+l.length*101}</text></g>`}
  svg+='<circle class="phead" r="26" fill="#fff" filter="url(#pg)"/></svg>';
  pcb.innerHTML=`<div class="pp" style="position:absolute;left:50%;top:50%;width:2400px;height:3200px;margin:-1600px 0 0 -1200px;transform-origin:50% 50%">${svg}</div><div style="position:absolute;left:-10%;right:-10%;top:0;height:24%;background:linear-gradient(#050204,transparent)"></div>`;
  pcbPlane=pcb.querySelector('.pp');pcbLive=pcb.querySelector('.plive');pcbHead=pcb.querySelector('.phead');pcb.querySelectorAll('.chip').forEach(g=>pcbChipEls[g.dataset.l]=g);ov.insertBefore(pcb,ov.firstChild)}
 const pcbWins=[{s:6,target:'FILTER'},{s:18,target:'DIST'}];
 function updatePcb(t){const b=D.bar;let w=null;for(const k of pcbWins){const t0=b*k.s+.05,t1=b*k.s+(k.s===6?.6:.72);if(t>=t0&&t<t1)w={...k,t0,t1}}const stage=document.getElementById('stage');
  if(!w){if(pcb)pcb.style.opacity=0;delete stage.dataset.pcb;return 0}if(!pcb)buildPcb();stage.dataset.pcb='1';
  const u=(t-w.t0)/(w.t1-w.t0);const ein=ease(clamp(u/.25,0,1)),eout=ease(clamp((u-.8)/.2,0,1));
  stage.style.transformOrigin='540px 900px';stage.style.transform=`scale(${1+9*ein*ein*(1-eout)})`;
  const op=clamp((u-.1)/.12,0,1)*(1-eout);pcb.style.opacity=op.toFixed(3);
  const fly=ease(clamp(u,0,1));pcbPlane.style.transform=`translateZ(${(-900+500*fly+900*eout).toFixed(0)}px) rotateX(${(58-8*fly).toFixed(1)}deg) rotateZ(${(-18+22*fly).toFixed(1)}deg) translateY(${(400-700*fly).toFixed(0)}px)`;
  const d=pcbRoutes[w.target];pcbLive.setAttribute('d',d);const len=pcbLive.getTotalLength();const pr=clamp((u-.15)/.55,0,1);
  pcbLive.style.strokeDasharray=`${(len*pr).toFixed(0)} ${len}`;const pt=pcbLive.getPointAtLength(len*pr);pcbHead.setAttribute('cx',pt.x);pcbHead.setAttribute('cy',pt.y);pcbHead.style.opacity=pr<1?1:0;
  for(const [l] of pcbChips){const g=pcbChipEls[l];const on=(l===w.target&&pr>=1)||(l==='OSC 1');g.querySelector('.cb').setAttribute('stroke',on?'#ff1f3a':'#5a1a24');g.querySelector('.cb').setAttribute('filter',on?'url(#pg)':'');g.querySelector('.ct').setAttribute('fill',on?'#ff4a62':'#d8c0c4')}
  return op}
 // ---- 3 · signal beam: a light pulse runs OSC -> FM -> FILTER -> AMP -> DIST across the panels at section changes
 let sig=null,sigFull,sigLit,sigHead,sigNodes=[],sigLen=0;
 function buildSig(){const ns='http://www.w3.org/2000/svg';sig=document.createElementNS(ns,'svg');sig.setAttribute('width',innerWidth);sig.setAttribute('height',innerHeight*1.4);sig.style.cssText='position:absolute;left:0;top:0;overflow:visible;pointer-events:none;transform:translateZ(30px)';
  const pts=['#osc1','#pw-fm','#osc2','.panel.filter','#amp','.distortion'].map(s=>{const r=rectOf(s);return r?[r.x+r.w/2,r.y+r.h/2]:null}).filter(Boolean);
  const d='M'+pts.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join(' L');
  sig.innerHTML=`<defs><filter id="sg" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
   <path class="sf" d="${d}" stroke="#ff1f3a" stroke-opacity=".3" stroke-width="5" fill="none" stroke-dasharray="14 12"/><path class="sl" d="${d}" stroke="#ff3a55" stroke-width="14" fill="none" filter="url(#sg)" stroke-linecap="round"/>
   ${pts.map(p=>`<circle class="sn" cx="${p[0]}" cy="${p[1]}" r="16" fill="#401018" stroke="#ff1f3a" stroke-width="3"/>`).join('')}<circle class="sh" r="18" fill="#fff" filter="url(#sg)"/>`;
  cam.appendChild(sig);sigFull=sig.querySelector('.sf');sigLit=sig.querySelector('.sl');sigHead=sig.querySelector('.sh');sigNodes=[...sig.querySelectorAll('.sn')].map((el,i)=>({el,at:0}));sigLen=sigLit.getTotalLength();
  let acc=0;const pp=pts;for(let i=0;i<pp.length;i++){if(i>0)acc+=Math.hypot(pp[i][0]-pp[i-1][0],pp[i][1]-pp[i-1][1]);sigNodes[i].at=acc/sigLen}}
 function updateSig(t){const b=D.bar;let w=null;for(const s of [14,22]){const t0=b*s-.42,t1=b*s+.5;if(t>=t0&&t<t1)w={t0,t1}}if(!w){if(sig)sig.style.opacity=0;return 0}if(!sig)buildSig();
  const u=(t-w.t0)/(w.t1-w.t0),pr=ease(clamp(u/.8,0,1));const op=clamp(u/.1,0,1)*(1-clamp((u-.85)/.15,0,1));sig.style.opacity=op.toFixed(3);
  sigLit.style.strokeDasharray=`${(sigLen*pr).toFixed(0)} ${sigLen}`;const pt=sigLit.getPointAtLength(sigLen*pr);sigHead.setAttribute('cx',pt.x);sigHead.setAttribute('cy',pt.y);
  sigNodes.forEach(n=>{const on=pr>=n.at-1e-3;n.el.setAttribute('fill',on?'#ff3a55':'#401018');n.el.setAttribute('r',on?22:16);n.el.setAttribute('filter',on?'url(#sg)':'')});return op}
 // ---- extra detail: sparks on every click, anamorphic flare sweep on section starts, kick light pulse
 let sparks=[],flare=null;
 function buildDetail(){for(let i=0;i<60;i++){const d=document.createElement('div');d.style.cssText='position:absolute;width:5px;height:5px;border-radius:50%;background:#fff;box-shadow:0 0 8px #ff1f3a,0 0 3px #fff;opacity:0';ov.appendChild(d);sparks.push(d)}
  flare=document.createElement('div');flare.style.cssText='position:absolute;left:-400px;width:1900px;height:6px;opacity:0;mix-blend-mode:screen;background:radial-gradient(ellipse at center,#fff 0,rgba(255,120,140,.9) 6%,rgba(255,31,58,.5) 22%,transparent 60%);filter:blur(1px)';
  const core=document.createElement('div');core.style.cssText='position:absolute;left:50%;top:50%;width:260px;height:260px;margin:-130px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.9),rgba(255,60,90,.35) 30%,transparent 65%)';flare.appendChild(core);ov.appendChild(flare)}
 function updateDetail(t){if(!flare)buildDetail();let si=0;
  for(const ct of clicks){const d=t-ct;if(d<0||d>=.5)continue;const q=cursorAt(ct);for(let j=0;j<12&&si<sparks.length;j++,si++){const a=j*0.5236+ct*7,v=380+((j*97)%5)*90;const x=q.x+Math.cos(a)*v*d,y=q.y+Math.sin(a)*v*d+900*d*d;const e=sparks[si];e.style.left=x+'px';e.style.top=y+'px';e.style.opacity=(1-d/.5).toFixed(2);e.style.transform=`scale(${(1.4-d*2).toFixed(2)})`}}
  for(;si<sparks.length;si++)sparks[si].style.opacity=0;
  let fo=0,fy=0,fx=0;for(const s of [2,6,10,14,18,22,26]){const d=t-D.bar*s;if(d>=-.05&&d<.55){const k=clamp((d+.05)/.6,0,1);fo=Math.sin(k*Math.PI);fy=560+((s*131)%700);fx=-500+1100*k}}
  flare.style.opacity=fo.toFixed(2);flare.style.top=fy+'px';flare.style.transform=`translateX(${fx.toFixed(0)}px) scaleY(${(1+fo*.6).toFixed(2)})`;
  let ke=0;for(const d of D.drums){const dt=t-d;if(dt>=0&&dt<.16)ke=Math.max(ke,1-dt/.16)}
  const rim=document.querySelector('#chassis .rim');if(rim)rim.style.boxShadow=`0 0 ${(24+60*ke).toFixed(0)}px rgba(255,31,58,${(.6+.4*ke).toFixed(2)}),inset 0 0 ${(18+30*ke).toFixed(0)}px rgba(255,31,58,${(.25+.35*ke).toFixed(2)})`;
  return ke}

 function keysAt(t){const on=new Set();for(const n of active(t)){let m=n.n;while(m<48)m+=12;while(m>71)m-=12;on.add(m)}for(const k of document.querySelectorAll('.key')){k.classList.toggle('on',on.has(+k.dataset.note))}}
 window.__promoFrame=async function(t){T=t;const bar=D.bar;
  // camera + motion blur by speed
  const c=camTransform(t),c2=camTransform(Math.max(0,t-1/D.fps));const dv=clamp((t-bar*1.75)/(bar*.95),0,1),de=1-ease(dv);
  cam.style.transformOrigin=`${c.cx}px ${c.cy}px`;
  let ke0=0;for(const d of D.drums){const dt=t-d;if(dt>=0&&dt<.12)ke0=Math.max(ke0,1-dt/.12)}const shx=Math.sin(t*173)*7*ke0,shy=Math.cos(t*151)*5*ke0;
  cam.style.transform=`translate(${c.tx+c.cx*(c.z-1)+shx}px,${c.ty+c.cy*(c.z-1)+shy}px) translateZ(${-2200*de}px) rotateX(${c.rx+40*de}deg) rotateY(${c.ry-28*de}deg) rotateZ(${-8*de}deg) scale(${c.z})`;
  // studio: beams sway, bokeh drift (depth of field), floor parallax, sheen sweep
  beams.forEach((b,i)=>{b.style.transform=`rotate(${Math.sin(t*.5+i*1.7)*14+(i-2)*6}deg)`;b.style.opacity=(.55+.45*Math.sin(t*.9+i)).toFixed(2)});
  bokeh.forEach(o=>{const x=(o.x*120-10+Math.sin(t*o.sp*.3+o.ph)*4-c.ry*.25*o.sp)%120,y=(o.y*120-10-t*o.sp*1.8)%120;o.el.style.left=(x<-10?x+120:x)+'%';o.el.style.top=(y<-10?y+120:y)+'%';o.el.style.filter=`blur(${o.blur+2}px)`;o.el.style.opacity=(.35+.35*Math.sin(t*o.sp+o.ph)).toFixed(2)});
  document.getElementById('bg').style.transform=`translateX(${-c.ry*6}px) translateY(${c.rx*3}px) scale(${1+(c.z-1)*.05})`;
  sheenEl.firstChild.style.left=(((t*22)%180)-50)+'%';
  const speed=(Math.hypot(c.tx-c2.tx,c.ty-c2.ty)+Math.abs(c.z-c2.z)*900)*.45;cam.style.filter=speed>6?`blur(${Math.min(3.2,(speed-6)*.09).toFixed(2)}px) drop-shadow(${Math.min(9,(speed-6)*.25).toFixed(1)}px 0 0 rgba(0,229,255,.35)) drop-shadow(${(-Math.min(9,(speed-6)*.25)).toFixed(1)}px 0 0 rgba(255,31,58,.45))`:'none';
  // engine state
  window.ingest(snapshot());keysAt(t);
  document.getElementById('midi-led').classList.toggle('lit',D.notes.some(n=>t>=n.t&&t<n.t+.2));
  // cursor
  const p=cursorAt(t);let press=0;for(const ct of clicks){const d=t-ct;if(d>=-.05&&d<.12)press=1}
  cursorEl.style.transform=`translate(${p.x}px,${p.y}px) scale(${press?.82:1})`;cursorEl.style.opacity=(t<bar*1.7||t>bar*26)?0:1;
  ripples.forEach(r=>r.style.opacity=0);let ri=0;for(const ct of clicks){const d=t-ct;if(d>=0&&d<.45&&ri<ripples.length){const r=ripples[ri++];const q=cursorAt(ct);r.style.left=q.x+'px';r.style.top=q.y+'px';r.style.opacity=(1-d/.45).toFixed(2);r.style.transform=`scale(${1+d*7})`}}
  // captions with glitch-in
  let cap=null,ci=-1;D.captions.forEach((k,i)=>{if(t>=k.t0&&t<k.t1){cap=k;ci=i}});
  if(cap){if(ci!==lastCap){capEl.querySelector('.t').textContent=cap.title;capEl.querySelector('.s').textContent=cap.sub;lastCap=ci}
   const a=t-cap.t0,o=cap.t1-t;const inT=eOut(a/.45),inS=eOut((a-.15)/.45),out=1-eIn(1-o/.22);const vis=Math.min(inT,o<.22?out:1);capEl.style.opacity=1;ov.querySelector("#capbg").style.opacity=vis;const g=a<.3?Math.round(Math.sin(t*90)*14*(1-a/.3)):0;
   const tt=capEl.querySelector('.t'),ss=capEl.querySelector('.s');tt.style.opacity=vis;tt.style.transform=`translateY(${(1-inT)*40}px)`;ss.style.opacity=Math.min(inS,o<.22?out:1);ss.style.transform=`translateY(${(1-inS)*30}px)`;
   capEl.style.transform=`translateX(${g}px)`;tt.style.textShadow=a<.3?`${g}px 0 #00e5ff,${-g}px 0 #ff1f3a,0 6px 20px #000`:'';
   capEl.querySelector('.bar').style.width=(140*eOut(a/.5))+'px';const hint=document.getElementById('hint');if(hint)hint.textContent=cap.title+' · '+cap.sub}else{capEl.style.opacity=0;ov.querySelector("#capbg").style.opacity=0}
  // intro: "presenta" then logo slam on bar 1
  const pre=intro.querySelector('.pre'),logo=intro.querySelector('.logo'),tag=intro.querySelector('.tag');
  if(false){intro.style.opacity=0;
   if(t<bar){pre.style.display='';logo.style.display='none';tag.style.display='none';pre.style.opacity=Math.min(1,t/.4);pre.style.letterSpacing=(.5+.2*t/bar)+'em'}
   else{pre.style.display='none';logo.style.display='';tag.style.display='';const a=t-bar;const s=a<.12?1.5-a/.12*.5:1+Math.max(0,.02-a*.01);const sh=a<.35?(Math.sin(a*120)*16*(1-a/.35)):0;
    logo.style.transform=`translate(${sh}px,${-sh*.5}px) scale(${s})`;tag.style.opacity=clamp((a-.25)/.3,0,1)}}else intro.style.opacity=0;
  intro.style.opacity=0;const introFlash=updateIntro(t);
  // outro
  if(t>=bar*26){const a=t-bar*26;outro.style.opacity=Math.min(1,a/.3);const s=a<.15?1.3-a/.15*.3:1;outro.querySelector('.logo').style.transform=`scale(${s})`;
   outro.querySelector('.cta').style.opacity=clamp((a-.6)/.3,0,1);outro.querySelector('.url').style.opacity=clamp((a-.9)/.3,0,1);outro.querySelector('.tag').style.opacity=clamp((a-.3)/.3,0,1)}else outro.style.opacity=0;
  { const h=ov.querySelector('#hdr');const z=camTransform(t).z;h.style.opacity=(t>bar*2.4&&t<bar*26?Math.max(0,1-(z-1)*5):0).toFixed(2); }
  // 3D effects: waveform tunnel in the drum fills, knob macro shots
  { const eo=updateExplode(t);cam.style.opacity=(1-eo).toFixed(3);const po=updatePcb(t);updateSig(t);updateDetail(t);
    if(po>0){cursorEl.style.opacity=(1-po).toFixed(2);capEl.style.opacity=(+capEl.style.opacity*(1-po)).toFixed(2);ov.querySelector('#capbg').style.opacity=(+ov.querySelector('#capbg').style.opacity*(1-po)).toFixed(2)} }
  { const to=updateTunnel(t),mo=updateMacro(t);if(to>0){cursorEl.style.opacity=(1-to).toFixed(2);capEl.style.opacity=(+capEl.style.opacity*(1-to)).toFixed(2)}if(mo>0.5){capEl.style.opacity=0;ov.querySelector('#capbg').style.opacity=0}const hd=ov.querySelector('#hdr');hd.style.opacity=(+hd.style.opacity*(1-Math.max(to,mo,+(pcb&&pcb.style.opacity)||0))).toFixed(2) }
  // flashes on impacts and section changes
  let fl=0;for(const ft of [bar*26,bar*2,bar*6,bar*10,bar*14,bar*18,bar*22]){const d=t-ft;if(d>=0&&d<.25)fl=Math.max(fl,(1-d/.25)*(ft===bar||ft===bar*26?.55:.22))}flash.style.background=introFlash>fl?'#fff':'#ff1f3a';flash.style.opacity=Math.max(fl,introFlash);
  await new Promise(requestAnimationFrame);return true};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(build,300));else setTimeout(build,300);
})();
