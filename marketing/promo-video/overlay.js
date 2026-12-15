'use strict';
// Promo overlay: mocked JUCE backend driven by a virtual clock + cursor, camera, captions, intro and end card.
(function(){
 const x=new XMLHttpRequest();x.open('GET','/__promo.json',false);x.send();const D=JSON.parse(x.responseText);
 let T=0;const eOut=k=>1-Math.pow(1-Math.max(0,Math.min(1,k)),4),eIn=k=>Math.pow(Math.max(0,Math.min(1,k)),3);const ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
 function valuesAt(t){let p=D.presetAt[0];for(const e of D.presetAt)if(e.t<=t)p=e;const v={...D.presets[p.index]};
  for(const r of D.ramps){if(r.t0<p.t||r.t0>t)continue;const k=r.t1>r.t0?Math.min(1,(t-r.t0)/(r.t1-r.t0)):1;v[r.id]=r.exp?r.from*Math.pow(r.to/r.from,k):r.from+(r.to-r.from)*k}return {v,patch:p.index}}
 const active=t=>D.notes.filter(n=>n.t<=t&&t<n.t+n.d);
 function snapshot(){const {v,patch}=valuesAt(T),m=D.meters[clamp(Math.round(T*D.fps),0,D.meters.length-1)]||[0,0,[]],a=active(T);
  return Object.assign({},v,{patch,tempo:140,voices:Math.min(16,a.length),peak:Math.max(m[0],m[1]),peakL:m[0],peakR:m[1],scope:m[2],midiActivity:D.notes.filter(n=>n.t<=T).length})}
 const cb=new Map();
 window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;let r=true;
  if(p.name==='snapshot'||p.name==='preset')r=snapshot();else if(p.name==='licenseInfo'||p.name==='updateInfo')r={enabled:false};
  setTimeout(()=>cb.get('__juce__complete')?.({promiseId:p.resultId,result:r}),0)}}};
 const css=`html,body{background:#050307!important;overflow:hidden}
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
  // beat pump on kicks
  let pump=0;for(const d of D.drums){const dt=t-d;if(dt>=0&&dt<.18)pump=Math.max(pump,(1-dt/.18)*.008)}
  const z=c.z*(1+pump),W=innerWidth,H=innerHeight;const tx=W/2-c.x*z,ty=H/2-c.y*z;
  // continuous orbit: wider angles on wide shots, gentle parallax when close
  const wide=clamp(1.7-c.z*.45,0.5,1);const ry=(Math.sin(t*.42)*18+Math.sin(t*.17+1)*7)*wide,rx=(12+Math.sin(t*.31+2)*6)*wide;return {z,tx,ty,rx,ry,cx:c.x,cy:c.y}}
 function elemPoint(sel,dx=.5,dy=.5){const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();return {x:r.left+r.width*dx,y:r.top+r.height*dy}}
 function knobNorm(id,v){const s=D.specs.find(s=>s.id===id);return (v-s.min)/(s.max-s.min)}
 function kfStart(k){if(k.sel===null||k.sel===undefined)return {x:k.x*innerWidth,y:k.y*innerHeight};return elemPoint(k.sel,k.dx??.5,k.dy??.5)}
 function kfEnd(k,t){if(!k.drag)return kfStart(k);const p=elemPoint(`[data-knob="${k.knob}"] canvas`);const z=camTransform(t).z;const u=clamp((t-k.t)/(k.t1-k.t),0,1);
  return {x:p.x+Math.sin(u*Math.PI)*6,y:p.y-(knobNorm(k.knob,lerp(k.from,k.to,ease(u)))-knobNorm(k.knob,k.from))*Math.min(70*z,170)}}
 const K=D.cursor.map(k=>k.drag?{...k,sel:`[data-knob="${k.knob}"] canvas`}:k);
 function cursorAt(t){let i=-1;for(let j=0;j<K.length;j++)if(K[j].t<=t)i=j;if(i<0)return kfStart(K[0]);const a=K[i],b=K[i+1];
  if(a.drag&&t<=a.t1)return kfEnd(a,t);const endA=a.drag?a.t1:a.t;const pa=a.drag?kfEnd(a,a.t1):kfStart(a);if(!b)return pa;
  const move=Math.min(.55,Math.max(.12,(b.t-endA)*.85)),start=b.t-move;if(t<start)return pa;const pb=kfStart(b);const k=ease(clamp((t-start)/move,0,1));
  const arc=Math.sin(k*Math.PI)*Math.min(60,Math.hypot(pb.x-pa.x,pb.y-pa.y)*.12);return {x:lerp(pa.x,pb.x,k),y:lerp(pa.y,pb.y,k)-arc}}
 function build(){const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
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
  for(const k of D.camera)if(k.sel)rectOf(k.sel);window.__promoReady=true}

 // ---- waveform tunnel (inside the oscilloscope during the drum fills)
 let tun,tunWorld,tunCore,rings=[],streaks=[];const TR=640,TN=30,TSP=250,TDEPTH=TN*TSP,TSPEED=3400;
 function buildTunnel(){tun=document.createElement('div');tun.id='tun';
  tun.style.cssText='position:absolute;inset:0;perspective:900px;perspective-origin:50% 48%;opacity:0;overflow:hidden;background:radial-gradient(circle at 50% 48%,#3a0a14,#0a0306 55%,#030102 80%)';
  tunCore=document.createElement('div');tunCore.style.cssText='position:absolute;left:50%;top:48%;width:900px;height:900px;margin:-450px 0 0 -450px;border-radius:50%;background:radial-gradient(circle,#fff 0,#ffb3bd 6%,#ff1f3a 18%,rgba(255,31,58,.25) 40%,transparent 68%);mix-blend-mode:screen';
  tunWorld=document.createElement('div');tunWorld.style.cssText='position:absolute;left:50%;top:48%;transform-style:preserve-3d';
  const ns='http://www.w3.org/2000/svg';
  for(let i=0;i<TN;i++){const svg=document.createElementNS(ns,'svg');const S=TR*2.8;svg.setAttribute('width',S);svg.setAttribute('height',S);svg.setAttribute('viewBox',`${-S/2} ${-S/2} ${S} ${S}`);
   svg.style.cssText=`position:absolute;left:${-S/2}px;top:${-S/2}px;overflow:visible`;const pl=document.createElementNS(ns,'polyline');pl.setAttribute('fill','none');
   const hot=i%4===0;pl.setAttribute('stroke',hot?'#ffe0e5':'#ff1f3a');pl.setAttribute('stroke-width',hot?5:9);pl.setAttribute('stroke-linejoin','round');pl.style.filter=`drop-shadow(0 0 ${hot?10:16}px #ff1f3a)`;
   svg.appendChild(pl);tunWorld.appendChild(svg);rings.push({svg,pl})}
  for(let i=0;i<70;i++){const d=document.createElement('div');const a=i*2.39996,r=TR*(1.05+((i*37)%40)/100);
   d.style.cssText=`position:absolute;width:6px;height:${90+(i*13)%120}px;left:${Math.cos(a)*r-3}px;top:${Math.sin(a)*r}px;background:linear-gradient(rgba(255,120,140,.9),transparent);border-radius:3px;transform-origin:3px 0`;
   tunWorld.appendChild(d);streaks.push({el:d,a,off:(i*331)%TDEPTH})}
  tun.appendChild(tunCore);tun.appendChild(tunWorld);ov.insertBefore(tun,ov.firstChild)}
 function scopeAt(t){const m=D.meters[clamp(Math.round(t*D.fps),0,D.meters.length-1)];return m||[0,0,[]]}
 function updateTunnel(t){let w=null;for(const k of D.tunnels||[])if(t>=k.t0-0.05&&t<k.t1)w=k;const stage=document.getElementById('stage');
  if(!w){tun.style.opacity=0;stage.style.transform='';return 0}
  const u=t-w.t0,dur=w.t1-w.t0;const ein=ease(clamp(u/0.32,0,1)),eout=ease(clamp((u-(dur-0.22))/0.22,0,1));
  // dive: zoom the whole stage into the oscilloscope as it sits on screen right now, then burst back out
  const sc=document.getElementById('scope').getBoundingClientRect();stage.style.transformOrigin=`${sc.left+sc.width/2}px ${sc.top+sc.height/2}px`;
  stage.style.transform=`scale(${1+11*ein*ein*(1-eout)})`;
  const op=clamp((u-0.16)/0.16,0,1)*(1-eout);tun.style.opacity=op.toFixed(3);
  const travel=u*TSPEED;const pk=scopeAt(t);const peak=Math.max(pk[0],pk[1]);
  tunWorld.style.transform=`scale(${1+eout*1.8}) rotateZ(${u*24}deg)`;
  tunCore.style.opacity=(.35+peak*.9).toFixed(2);tunCore.style.transform=`scale(${.55+peak*.7})`;
  rings.forEach((r,i)=>{const pos=((i*TSP+travel)%TDEPTH+TDEPTH)%TDEPTH,z=-TDEPTH+pos+500;const age=(-z)/TSPEED;const sc=scopeAt(t-age*0.9)[2]||[];const n=sc.length||1;
   const pts=[];for(let a=0;a<=120;a++){const th=a/120*Math.PI*2;let v=0;if(sc.length){const c0=Math.floor(a/120*(n-1));let m=0;for(let q=-3;q<=3;q++){m+=sc[clamp(c0+q,0,n-1)]}v=m/7}const rr=TR*(1+.4*v+.035*Math.sin(th*6+i));pts.push((Math.cos(th)*rr).toFixed(1)+','+(Math.sin(th)*rr).toFixed(1))}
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
 function updateMacro(t){let w=null;for(const k of D.macros||[])if(t>=k.t0-0.3&&t<k.t1+0.3)w=k;if(!w){mac.style.opacity=0;return 0}
  const a=Math.min(ease(clamp((t-(w.t0-0.3))/0.3,0,1)),ease(clamp((w.t1+0.3-t)/0.3,0,1)));mac.style.opacity=a.toFixed(3);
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
 function keysAt(t){const on=new Set();for(const n of active(t)){let m=n.n;while(m<48)m+=12;while(m>71)m-=12;on.add(m)}for(const k of document.querySelectorAll('.key')){k.classList.toggle('on',on.has(+k.dataset.note))}}
 window.__promoFrame=async function(t){T=t;const bar=D.bar;
  // camera + motion blur by speed
  const c=camTransform(t),c2=camTransform(Math.max(0,t-1/D.fps));const dv=clamp((t-bar*1.75)/(bar*.95),0,1),de=1-ease(dv);
  cam.style.transformOrigin=`${c.cx}px ${c.cy}px`;
  cam.style.transform=`translate(${c.tx+c.cx*(c.z-1)}px,${c.ty+c.cy*(c.z-1)}px) translateZ(${-2200*de}px) rotateX(${c.rx+40*de}deg) rotateY(${c.ry-28*de}deg) rotateZ(${-8*de}deg) scale(${c.z})`;
  // studio: beams sway, bokeh drift (depth of field), floor parallax, sheen sweep
  beams.forEach((b,i)=>{b.style.transform=`rotate(${Math.sin(t*.5+i*1.7)*14+(i-2)*6}deg)`;b.style.opacity=(.55+.45*Math.sin(t*.9+i)).toFixed(2)});
  bokeh.forEach(o=>{const x=(o.x*120-10+Math.sin(t*o.sp*.3+o.ph)*4-c.ry*.25*o.sp)%120,y=(o.y*120-10-t*o.sp*1.8)%120;o.el.style.left=(x<-10?x+120:x)+'%';o.el.style.top=(y<-10?y+120:y)+'%';o.el.style.filter=`blur(${o.blur+2}px)`;o.el.style.opacity=(.35+.35*Math.sin(t*o.sp+o.ph)).toFixed(2)});
  document.getElementById('bg').style.transform=`translateX(${-c.ry*6}px) translateY(${c.rx*3}px) scale(${1+(c.z-1)*.05})`;
  sheenEl.firstChild.style.left=(((t*22)%180)-50)+'%';
  const speed=(Math.hypot(c.tx-c2.tx,c.ty-c2.ty)+Math.abs(c.z-c2.z)*900)*.45;cam.style.filter=speed>6?`blur(${Math.min(3.2,(speed-6)*.09).toFixed(2)}px)`:'none';
  // engine state
  window.STING_VISIBILITY(true);await new Promise(r=>setTimeout(r,8));keysAt(t);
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
  if(t<bar*2){intro.style.opacity=t<bar*1.75?1:Math.max(0,1-(t-bar*1.75)/(bar*.25));
   if(t<bar){pre.style.display='';logo.style.display='none';tag.style.display='none';pre.style.opacity=Math.min(1,t/.4);pre.style.letterSpacing=(.5+.2*t/bar)+'em'}
   else{pre.style.display='none';logo.style.display='';tag.style.display='';const a=t-bar;const s=a<.12?1.5-a/.12*.5:1+Math.max(0,.02-a*.01);const sh=a<.35?(Math.sin(a*120)*16*(1-a/.35)):0;
    logo.style.transform=`translate(${sh}px,${-sh*.5}px) scale(${s})`;tag.style.opacity=clamp((a-.25)/.3,0,1)}}else intro.style.opacity=0;
  // outro
  if(t>=bar*26){const a=t-bar*26;outro.style.opacity=Math.min(1,a/.3);const s=a<.15?1.3-a/.15*.3:1;outro.querySelector('.logo').style.transform=`scale(${s})`;
   outro.querySelector('.cta').style.opacity=clamp((a-.6)/.3,0,1);outro.querySelector('.url').style.opacity=clamp((a-.9)/.3,0,1);outro.querySelector('.tag').style.opacity=clamp((a-.3)/.3,0,1)}else outro.style.opacity=0;
  { const h=ov.querySelector('#hdr');const z=camTransform(t).z;h.style.opacity=(t>bar*2.4&&t<bar*26?Math.max(0,1-(z-1)*5):0).toFixed(2); }
  // 3D effects: waveform tunnel in the drum fills, knob macro shots
  { const to=updateTunnel(t),mo=updateMacro(t);if(to>0){cursorEl.style.opacity=(1-to).toFixed(2);capEl.style.opacity=(+capEl.style.opacity*(1-to)).toFixed(2)}if(mo>0.5){capEl.style.opacity=0;ov.querySelector('#capbg').style.opacity=0}const hd=ov.querySelector('#hdr');hd.style.opacity=(+hd.style.opacity*(1-Math.max(to,mo))).toFixed(2) }
  // flashes on impacts and section changes
  let fl=0;for(const ft of [bar,bar*26,bar*2,bar*6,bar*10,bar*14,bar*18,bar*22]){const d=t-ft;if(d>=0&&d<.25)fl=Math.max(fl,(1-d/.25)*(ft===bar||ft===bar*26?.55:.22))}flash.style.opacity=fl;
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return true};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(build,300));else setTimeout(build,300);
})();
