'use strict';
// Promo overlay: mocked JUCE backend driven by a virtual clock + cursor, camera, captions, intro and end card.
(function(){
 const x=new XMLHttpRequest();x.open('GET','/__promo.json',false);x.send();const D=JSON.parse(x.responseText);
 let T=0;const eOut=k=>1-Math.pow(1-Math.max(0,Math.min(1,k)),4);const ease=k=>k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
 // capture.cjs passes only kicksample starts. Quantize once, never integrate over earlier calls.
 // Keep the 30 Hz art direction for spatial spacing and shutter duration.
 const referenceRate=30;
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
 // Use the real emblem for the capture page instead of requesting /favicon.ico.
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
 const css=`#instrument,#instrument *{animation:none!important;transition:none!important;text-rendering:geometricPrecision}
 html,body{background:#050307!important;overflow:hidden}
 #stage{position:fixed;inset:0;perspective:1700px;perspective-origin:50% 45%;overflow:hidden;background:radial-gradient(ellipse 120% 60% at 50% 38%,#2a0912 0%,#12060a 40%,#050307 75%)}
 #bg, #bg canvas, #sheen canvas{position:absolute;inset:0;width:100%;height:100%}
 #cam{position:absolute;inset:0;transform-origin:0 0;transform-style:preserve-3d}
 #chassis{position:absolute;transform-style:preserve-3d;pointer-events:none}
 #chassis .back{position:absolute;inset:-6px;border-radius:18px;background:linear-gradient(135deg,#3a1018,#0d0609 40%,#1a0a0e);transform:translateZ(-46px);box-shadow:0 0 120px 30px rgba(255,31,58,.25),0 60px 120px rgba(0,0,0,.9)}
 #chassis .side{position:absolute;inset:-1px;border-radius:14px;background:linear-gradient(115deg,#471622,#19070e 15%,#0b0507 82%,#471522)}
 #chassis .rim{position:absolute;inset:-3px;border-radius:14px;border:2px solid rgba(255,60,85,.55);box-shadow:0 0 54px 7px rgba(255,26,45,.85),inset 0 0 18px rgba(255,31,58,.25);transform:translateZ(1px)}
 #sheen{position:absolute;pointer-events:none;transform:translateZ(2px);overflow:hidden;border-radius:12px}
 #sheen i{position:absolute;top:-20%;width:28%;height:140%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.10),rgba(255,210,220,.18),rgba(255,255,255,.08),transparent);transform:skewX(-18deg)}
 #instrument{-webkit-box-reflect:below 46px linear-gradient(transparent 62%,rgba(255,255,255,.16))}
 #ov{position:fixed;inset:0;pointer-events:none;z-index:9999;font-family:-apple-system,"Segoe UI",system-ui,"Helvetica Neue",Arial,sans-serif;overflow:hidden}
 #ov .vig{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 47%,transparent 53%,rgba(5,0,3,.62) 102%)}
 #ov .flash{position:absolute;inset:0;opacity:0}
 #ov .grain{position:absolute;inset:0}
 #cursor{position:absolute;left:0;top:0;width:42px;height:42px;transform-origin:5px 3px;filter:drop-shadow(0 0 5px #ff1f3a) drop-shadow(0 3px 4px #000)}
 #feedback{position:absolute;inset:0}
 #capbg{position:absolute;left:0;right:0;bottom:0;height:720px;background:linear-gradient(transparent,#070308ee 43%,#060205 91%)}
 #cap{position:absolute;left:74px;right:134px;bottom:313px;color:white}
 #cap .t{font:italic 1000 100px/1.05 system-ui,sans-serif;letter-spacing:-.035em;text-shadow:0 5px 16px #000;white-space:nowrap;width:max-content;transform-origin:0 50%}
 #cap .s{margin-top:16px;font-size:36px;font-weight:600;letter-spacing:.03em;color:#ffdfdf;text-shadow:0 2px 6px #000}
 #cap .bar{height:7px;background:#ff1731;margin-bottom:24px;box-shadow:0 0 17px #ff101f}
 #outro{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;color:#fff;padding-top:218px;background:radial-gradient(ellipse 75% 39% at 50% 31%,#6a081580,#140309bb 62%,transparent);opacity:0}
 #outro .logo{text-align:center;font-size:148px;font-weight:1000;font-style:italic;letter-spacing:-.05em;line-height:.9;text-shadow:0 0 40px #ff1f3a66,0 8px 20px #000}
 #outro .logo b{color:#ff1c35}
 #outro .em{width:218px;margin-bottom:33px;filter:drop-shadow(0 0 24px #ff1f3acc)}
 #outro .tag{font-size:30px;letter-spacing:.21em;font-weight:700;margin:36px 0 50px;color:#ffd5db}
 #outro .cta{font-size:58px;font-weight:1000;font-style:italic;line-height:1.15;padding:17px 42px 21px 36px;background:#f20c26;box-shadow:0 0 53px #ff001455;transform:skewX(-7deg);color:white}
 #outro .url{margin-top:26px;font-size:53px;font-weight:750;color:#fff;text-shadow:0 3px 10px #000}
 #hdr,#capbg,#cap,#outro{will-change:opacity}
 #hdr{position:absolute;top:165px;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:8px;color:#fff}
 #hdr img{width:105px;filter:drop-shadow(0 0 14px #ff1f3a99)}
 #hdr div{font-size:52px;font-weight:1000;font-style:italic;letter-spacing:-.025em;text-shadow:0 0 24px #ff1f3a88}
 #hdr div b{color:#ff1931}
 #hdr small{font-size:24px;letter-spacing:.4em;color:#ffb3bd;font-weight:700}
 #instrument .key.on{transform:translateY(3px) scaleY(.95);transform-origin:50% 0;box-shadow:inset 0 8px 12px #420008ae,0 0 15px #f12942!important}
 #instrument .hit{box-shadow:inset 0 0 8px #fff5cd,0 0 15px #ff1432!important;outline:1px solid #ffc7bc}
`;
 const cursorSvg='<svg id="cursor" viewBox="0 0 24 24"><path d="M3 2 L3 19 L7.6 14.8 L10.6 21.6 L13.6 20.3 L10.7 13.6 L17 13.6 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
 let sheenEl,ov,cam,cursorEl,capEl,outro,flash;
 const rects=new Map();
 function rectOf(sel){if(!rects.has(sel)){const e=document.querySelector(sel);if(!e){rects.set(sel,null);return null}
   const prev=cam.style.transform;cam.style.transform='none';const r=e.getBoundingClientRect();cam.style.transform=prev;rects.set(sel,{x:r.left,y:r.top,w:r.width,h:r.height})}return rects.get(sel)}
 function camAt(t){const K=D.camera;let i=0;while(i<K.length-1&&K[i+1].t<=t)i++;const a=K[i],b=K[Math.min(i+1,K.length-1)];const k=b.t>a.t?ease(clamp((t-a.t)/(b.t-a.t),0,1)):0;
  const pt=f=>{if(!f.sel)return {x:innerWidth/2,y:innerHeight/2,z:f.zoom};const r=rectOf(f.sel);return r?{x:r.x+r.w/2,y:r.y+r.h/2,z:f.zoom}:{x:innerWidth/2,y:innerHeight/2,z:1}};
  const A=pt(a),B=pt(b);return {x:lerp(A.x,B.x,k),y:lerp(A.y,B.y,k),z:lerp(A.z,B.z,k)}}
 function camTransform(t){const c=camAt(t);
  const pump=kickEnv(t)*.011;
  const z=c.z*(1+pump);
  // continuous orbit: wider angles on wide shots, gentle parallax when close
  const wide=clamp(1.7-c.z*.45,0.5,1);const ry=(Math.sin(t*.42)*18+Math.sin(t*.17+1)*7)*wide,rx=(12+Math.sin(t*.31+2)*6)*wide;return {z,rx,ry,cx:c.x,cy:c.y}}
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
 const hits=K.filter(k=>k.click);
 function cursorAt(t){let i=-1;for(let j=0;j<K.length;j++)if(K[j].t<=t)i=j;if(i<0)return kfStart(K[0]);const a=K[i],b=K[i+1];
  if(a.drag&&t<=a.t1)return kfEnd(a,t);const endA=a.drag?a.t1:a.t;const pa=a.drag?kfEnd(a,a.t1):kfStart(a);if(!b)return pa;
  const move=a.silent||b.silent?Math.min(.075,b.t-endA):Math.min(.55,Math.max(.12,(b.t-endA)*.85)),start=b.t-move;if(t<start)return pa;const pb=kfStart(b);const k=ease(clamp((t-start)/move,0,1));
  const arc=Math.sin(k*Math.PI)*Math.min(60,Math.hypot(pb.x-pa.x,pb.y-pa.y)*.12);return {x:lerp(pa.x,pb.x,k),y:lerp(pa.y,pb.y,k)-arc}}
 async function build(){
  // Disable the periodic JUCE poll. Only the virtual clock may advance the UI.
  window.STING_VISIBILITY(false);
  window.ingest(snapshot());
  const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  const stage=document.createElement('div');stage.id='stage';stage.innerHTML='<div id="bg"></div>';
  cam=document.createElement('div');cam.id='cam';while(document.body.firstChild)cam.appendChild(document.body.firstChild);stage.appendChild(cam);document.body.appendChild(stage);
  const ins=document.getElementById('instrument').getBoundingClientRect();const ch=document.createElement('div');ch.id='chassis';Object.assign(ch.style,{left:ins.left+'px',top:ins.top+'px',width:ins.width+'px',height:ins.height+'px'});
  // Parallel slices give the enclosure depth without intersecting Chromium's
  // reflected UI plane at grazing angles. Side walls at 90° can occlude keys.
  ch.innerHTML='<div class="back"></div><div class="rim"></div>';
  for(let z=40;z>=8;z-=8){
   const plate=document.createElement('div');
   plate.className='side';
   plate.style.transform=`translateZ(-${z}px)`;
   ch.appendChild(plate);
  }
  cam.insertBefore(ch,cam.firstChild);sheenEl=document.createElement('div');sheenEl.id='sheen';Object.assign(sheenEl.style,{left:ins.left+'px',top:ins.top+'px',width:ins.width+'px',height:ins.height+'px'});sheenEl.innerHTML='<i></i>';cam.appendChild(sheenEl);
  ov=document.createElement('div');ov.id='ov';ov.innerHTML=`<div id="hdr"><img src="logo_emblem.png"><div>RADICAL <b>KRICKER</b></div><small>NEWSTYLE VST3</small></div><div id="capbg"></div><div id="cap"><div class="bar"></div><div class="t"></div><div class="s"></div></div>
   <div class="card" id="outro"><img class="em" src="logo_emblem.png"><div class="logo">RADICAL<br><b>KRICKER</b></div><div class="tag">VST3 · WINDOWS · MACOS</div><div class="cta">DEMO GRATIS 7 DÍAS</div><div class="url">payhip.com/b/RfxtX</div></div>
   <canvas id="feedback" width="1080" height="1920"></canvas><div class="vig"></div><div class="flash"></div><div class="grain"></div>${cursorSvg}`;document.body.appendChild(ov);
  buildTunnel();buildMacro();
  cursorEl=ov.querySelector('#cursor');capEl=ov.querySelector('#cap');outro=ov.querySelector('#outro');flash=ov.querySelector('.flash');
  for(const k of D.camera)if(k.sel)rectOf(k.sel);
  buildStudio();buildIntro();buildSig();sig.style.opacity=0;
  await Promise.all([...document.images].map(img=>img.decode()));
  window.__promoReady=true;
 }

 // ---- waveform tunnel: camera travelling inside a stack of oscilloscope traces
 let tun,tunCtx,tunBloom,tunMist;
 function buildTunnel(){
  const surface=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{alpha:false})};
  tunCtx=surface(1080,1920);tun=tunCtx.canvas;tun.id='tun';
  tun.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0';
  // Keep the two optical bloom passes well below the output resolution.
  tunBloom=surface(270,480);tunMist=surface(90,160);
  ov.insertBefore(tun,ov.firstChild);
 }
 function scopeAt(t){const m=D.meters[clamp(Math.round(t*D.fps),0,D.meters.length-1)];return m||[0,0,[]]}
 function updateTunnel(t){
  const slot=(D.tunnels||[]).findIndex(w=>t>=w.t0&&t<w.t1);
  if(slot<0){tun.style.opacity='0';return 0}
  const {t0,t1}=D.tunnels[slot],u=t-t0,left=t1-t,op=.35+.65*eOut(u/.1);
  tun.style.opacity=op.toFixed(3);
  const c=tunCtx,{sin,cos,sqrt,PI}=Math,tau=2*PI;
  const {peak,phase}=beatAt(t),power=.72*peak+.28*Math.pow(1-phase,3);
  const surge=ease(clamp(1-left/.45,0,1)),burst=Math.pow(clamp(1-left/.22,0,1),3);
  const dir=slot===1?-1:1,offset=slot*2.15,rate=1+.09*slot;
  const camZ=1.05+rate*u*(3.3+u*(1.08+u*.445))+.92*surge-.031*cos(tau*phase);
  const pathX=h=>dir*(.23*sin(.61*h-.9+offset)+.17*sin(.25*h+.45));
  const pathY=h=>.15*sin(.77*h+.3+offset)+.17*cos(.4*h+.33-offset);
  const camX=pathX(camZ)+.085*cos(u*6.2+.1+offset),camY=pathY(camZ)+.055*sin(u*7-.8-offset);
  const roll=dir*(.31*sin(u*3+.2+offset)-.15)+slot*.13*u,cr=cos(roll),sr=sin(roll);
  const cx=540+54*sin(u*4.58-.43+offset)*(1-burst),cy=960+91*cos(u*3.1+.97-offset)*(1-burst);
  const focal=1250*(1-.045*power+.055*sin(9*u)+.36*burst-.23*(1-eOut(u/.17)));
  const fx=cx+(pathX(camZ+17)-camX)*focal/17,fy=cy+(pathY(camZ+17)-camY)*focal/17;
  c.save();c.fillStyle='#060205';c.fillRect(0,0,1080,1920);
  c.globalCompositeOperation='lighter';c.lineJoin='round';c.lineCap='round';
  function light(w,h,color,strength){
   c.save();c.translate(fx,fy);c.scale(w,h);
   const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
   c.fillStyle=g;c.globalAlpha=Math.min(1,strength);c.fillRect(-1,-1,2,2);c.restore();
  }
  light(1020,1240,'#5a0812',.18+.1*power);
  function stroke(col,width,opacity,path){
   c.strokeStyle=col;c.lineWidth=width;c.globalAlpha=Math.min(1,opacity);if(path)c.stroke(path);else c.stroke();
  }
  for(let i=64;i>=0;i--){
   const h=i*.52+.05+.052*sin(i*2.7-.1),z=h-camZ;
   if(z<.48||z>19)continue;
   const visibility=clamp((z-.48)/.54,0,1)*clamp((19-z)/9,0,1);
   const gain=visibility*(.73+.32*power)*clamp(3.35/z,.21,1.14)*(.86+.14*cos(h*3.43-u*6));
   // Assign one real analysis frame to each plane. A plane retains its waveform
   // while the camera approaches, so it never pops between unrelated transients.
   const wave=scopeAt(t0+(i%Math.round((t1-t0)*referenceRate))/referenceRate)[2]||[],n=wave.length;
   let amplitude=.016;
   for(let j=0;j<n;j++)amplitude=Math.max(amplitude,Math.abs(wave[j]));
   const dx=pathX(h)-camX,dy=pathY(h)-camY,twist=.12*h+.08*sin(h*.6)+dir*.33*u;
   const rad=1+.044*sin(z*2.3+u*4.1)+.052*power,depth=.132+.054*power+.032*sin(h*2.7-u*4.2);
   const count=z<3?768:z<7?512:256;
   const ring=new Path2D();
   for(let j=0;j<count;j++){
    const a=tau*j/count,k=n*j/count,p=Math.floor(k);
    const sample=n?lerp(wave[p],wave[(p+1)%n],k-p)/amplitude:0;
    const base=6*a+h*.47+u*1.6,v=16*a+.72*sin(base)+h*.6-u*3.3;
    const env=.12+.88*Math.pow(.5+.5*cos(4*a+.6*sin(3*a+1.3)+h*.63-2*u),1.25);
    const edge=sin(v)+.42*sin(2*v+.79)+.27*sin(3*v+.7)+.145*sin(4*v+1.16);
    const q=.72*sample+.27*sin(base)+.14*cos(2*base+1.3)+env*(.67*edge+.20*sin(53*a+.9*sin(v)+h*.48+u*5)+.09*sin(110*a+h*.35-u*8));
    const r=rad+depth*q,x=dx+r*cos(a+twist),y=dy+r*sin(a+twist),d=z+.055*q;
    const scale=focal/sqrt(d*d+.11*(x*x+y*y));
    ring.lineTo(cx+(x*cr-y*sr)*scale,cy+(x*sr+y*cr)*scale);
   }
   ring.closePath();
   const width=clamp(8.7/z,.95,7.8);
   stroke('#ff001a',width*3.5,gain*.16,ring);
   stroke('#ff0a28',width*1.65,gain*.45,ring);
   stroke('#ff3444',width,gain,ring);
   stroke('#ffadae',width*.35,gain*.54,ring);
   if(z<7){
    const echo=.027+.019*sin(h*5.2-u*4);
    c.save();c.translate(cx*echo,cy*echo);c.scale(1-echo,1-echo);
    stroke('#ff283b',width*.54,.47*gain,ring);c.restore();
   }
  }
  // Fixed points in depth, wrapped beyond the vanishing point. No particle history.
  for(let b=0;b<4;b++){
   c.beginPath();
   for(let i=b;i<2400;i+=4){
    const a=i*2.39996323+roll,r=.35+1.4*((i*.41421356)%1);
    const z=.5+((i*3.73341-camZ*1.4+32)%16),x=(r*cos(a)-camX)*focal/z,y=(r*sin(a)-camY)*focal/z;
    const tail=i%5===0?1+.27/z:1.0025;
    c.moveTo(cx+x,cy+y);c.lineTo(cx+x*tail,cy+y*tail);
   }
   stroke('#ff5335',.7+b*.38,(.12+.105*b)*(.7+.6*power));
  }
  c.globalAlpha=1;
  for(const g of [tunBloom,tunMist]){
   const src=g===tunBloom?tun:tunBloom.canvas;
   g.drawImage(src,0,0,g.canvas.width,g.canvas.height);
   // Apply a tiny blur in the reduced buffer only.
   g.filter=g===tunBloom?'blur(1.25px)':'blur(1.9px)';
   g.drawImage(g.canvas,0,0);g.filter='none';
   c.globalAlpha=g===tunBloom?.85:.72;c.drawImage(g.canvas,0,0,1080,1920);
  }
  const flare=1+.22*power+burst*4;
  light(570*flare,570*flare,'#a5192c',.48+.38*burst);
  light(235*flare,235*flare,'#ff646c',.85);
  light(103*flare,103*flare,'#ffb2b7',.89);
  light(45*flare,45*flare,'#ffffff',1);
  light(1270,18*flare,'#ff5a6c',.32);
  light(960,4*flare,'#ffc6ce',.76);
  if(burst>0)light(1700,2200,'#ffbdc6',burst);
  c.restore();return op;
 }

 // ---- Macro insert. Orthographic projection of a turned, fluted cylinder.
 // Brushing and fingerprints rotate with the workpiece. Lights stay in camera space.
 let mac,macBrush;
 function buildMacro(){
  mac=document.createElement('canvas'); mac.width=1080; mac.height=1920; mac.id='mac';
  mac.style.cssText='position:absolute;inset:0;pointer-events:none;opacity:0';
  ov.insertBefore(mac,ov.firstChild.nextSibling);
  macBrush=document.createElement('canvas'); macBrush.width=macBrush.height=560;
  const c=macBrush.getContext('2d'); c.translate(280,280);
  let seed=638; const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<620;i++){
   c.beginPath(); c.arc(0,0,i*.45,0,Math.PI*2); c.lineWidth=.25+rnd()*.7;
   c.strokeStyle=rnd()>.5?'#ffffff16':'#08000460';c.stroke();
  }
  for(let i=0;i<550;i++){
   c.fillStyle=rnd()>.5?'#ffede534':'#19010684'; c.fillRect(rnd()*560-280,rnd()*560-280,rnd()*2,rnd()*2);
  }
  c.translate(94,-86);c.rotate(.56);
  for(let i=0;i<23;i++){
   c.beginPath();c.ellipse(0,0,12+i*3,20+i*4,.03*Math.sin(i),-.8+rnd()*.6,3+rnd());
   c.strokeStyle='rgba(247,223,203,'+(.008+.038*rnd())+')';c.lineWidth=1.6;c.stroke();
  }
 }
 const fmtVal=(id,v)=>id==='cut'?(v>=1000?(v/1000).toFixed(2)+' kHz':Math.round(v)+' Hz'):v.toFixed(1)+' dB';
 function updateMacro(t){
  const w=D.macros.find(k=>t>=k.t0-D.beat/3&&t<Math.ceil(k.t1/D.beat)*D.beat);
  if(!w){mac.style.opacity=0;return 0}
  const end=Math.ceil(w.t1/D.beat)*D.beat;
  const a=ease(Math.min(progress(t,w.t0-D.beat/3,w.t0),1-progress(t,w.t1,end)));
  mac.style.opacity=a; cam.style.opacity=1-.92*a;
  const c=mac.getContext('2d'),v=valuesAt(t).v[w.knob],n=knobNorm(w.knob,v),isCut=w.knob==='cut';
  const tau=Math.PI*2,theta=k=>tau*(-.625+.75*k),ang=theta(n),{peak}=beatAt(t),kick=kickEnv(t);
  const u=clamp((t-w.t0)/(w.t1-w.t0),0,1),travel=isCut?u:1-u;
  const tilt=.54+.095*travel, height=198*Math.sqrt(1-tilt*tilt),z=.92+.085*a+.045*u+.006*kick;
  const grad=(g,colors)=>{colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g};
  const cone=(r,...colors)=>grad(c.createConicGradient(r,0,0),colors);
  const fade=(x,y,r,...colors)=>grad(c.createRadialGradient(x,y,0,x,y,r),colors);
  const disc=(r,col,x=0,y=0)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()};
  const line=(x,y,X,Y,size,col)=>{c.lineWidth=size;c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()};
  const glow=(r=0,col='#ff112b')=>{c.shadowColor=col;c.shadowBlur=r};
  c.fillStyle="#0c0509";c.fillRect(0,0,1080,1920);c.save();
  c.translate(536+42*(travel-.5),940+36*(travel-.5));c.rotate(-.07+.10*travel);c.scale(z,z);
  // Smooth focus falloff into the actual camera feed beneath the insert.
  c.fillStyle=fade(0,10,1020,'#2d2429','#20191d','#150f14','#120b10dc','#10060b00');c.fillRect(-900,-1200,1800,2400);
  c.save();c.scale(1,tilt);
  disc(675,fade(-40,50,675,'#000','#000d','#0000'),-40,50);
  disc(508,fade(0,0,508,'#c40016','#e8022020','#ff182700'));
  for(const sign of [-1,1]){
   c.save(); c.translate(sign*464,-569);c.rotate(sign*.5);
   disc(22,'#060408');disc(18,cone(.4,'#140f12','#84787d','#201e23','#afa9ac','#140f12'));
   line(-13,0,13,0,5,'#08050b'); c.restore();
  }
  c.textAlign='center';c.font='700 41px Arial';c.fillStyle='#cec1bf';
  c.fillText(isCut?'20':'0',-350,385);c.fillText(isCut?'20k':'36',350,385);
  // Scale and separate translucent LED lenses. Only brightness follows audio.
  c.lineCap='round';
  for(let i=0;i<=48;i++){
   const k=i/48,x=Math.cos(theta(k)),y=Math.sin(theta(k)),major=i%6===0;
   line(x*402,y*402,x*(major?443:421),y*(major?443:421),major?5:3,major?'#fff5ed':'#92868b');
   line(x*343,y*343,x*370,y*370,17,'#090407');
   if(k<=n){
    glow(12+16*peak+6*kick);line(x*345,y*345,x*368,y*368,13,'#ff0a28');
    glow(5);line(x*347,y*347,x*366,y*366,6,'#ff8b95');glow();
   }else line(x*345,y*345,x*368,y*368,11,'#42161b');
  }
  disc(323,'#08060b');disc(314,cone(.5,'#100d10','#a07379','#2b1d21','#ad2a34','#100d10'));disc(309,'#130d10');
  const h=height/tilt,R=291;
  const body=grad(c.createLinearGradient(-R,0,R,0),['#5d141f','#30232c','#07060a','#2e282c','#736668','#221920','#09050a','#372025','#981320']);
  c.fillStyle=body;c.beginPath();c.arc(0,-h+20,R,Math.PI,tau);c.arc(0,-15,R,0,Math.PI);c.fill();
  // Project each groove onto the visible side of the turning barrel.
  for(let i=0;i<126;i++){
   const q=ang+i*tau/126,y=Math.sin(q);if(y<=0)continue;
   const x=R*Math.cos(q);
   line(x,R*y-h+24,x,R*y-19,9*y,'#050408dc');
   line(x-4*y,R*y-h+24,x-4*y,R*y-23,1.9*y,'rgba(255,230,221,'+(.12+.32*Math.pow(Math.cos(q+travel*.65-1.6),10))+')');
  }
  c.translate(0,-h);
  const light=travel*.62+.21*n;
  const steel=cone(light,'#320b16','#aa626c','#fff7f4','#a4898e','#422d36','#be9295','#fff5ef','#64555b','#100f16','#635b61','#fff3ed','#e85e6a','#320b16');
  glow(15+peak*20,'#fd133495');disc(296,steel,0,19);glow();
  disc(296,'#210f17',0,7);disc(296,steel);disc(285,'#21191f');disc(282,steel);disc(278,'#0e0a0e');
  disc(272,cone(light-.9,'#171318','#302a30','#736a70','#292327','#1c191d','#121115','#151316','#363139','#544950','#211d22','#171318','#121015','#171318'));
  disc(272,fade(0,0,272,'#0000','#0000','#0000','#0001','#050209a0'));
  c.save();c.rotate(ang);c.beginPath();c.arc(0,0,271,0,tau);c.clip();c.drawImage(macBrush,-280,-280);
  line(111,0,261,0,27,'#0a0408');glow(18+peak*20);
  line(112,0,259,0,16,'#ff082a');glow(8);line(113,0,259,0,6,'#ffb7bd');glow();
  // Use the very same matrix for the mouse hotspot and the LED inlay.
  const hot=c.getTransform().transformPoint(new DOMPoint(164,0));c.restore();c.restore();c.restore();
  const p=cursorAt(t),x=lerp(p.x,hot.x,a),y=lerp(p.y,hot.y,a);
  cursorEl.style.transform='translate('+(x-4)+'px,'+(y-3)+'px) scale('+(1+a*(1.55-.38*Number(t>=w.t0&&t<w.t1)))+')';
  // Recessed glass display remains horizontal for reading on a phone.
  c.save();c.translate(540,1370);c.textAlign='center';c.textBaseline='middle';
  const bezel=(w,h,r,fill)=>{c.beginPath();c.roundRect(-w/2,-h/2,w,h,r);c.fillStyle=fill;c.fill()};
  // A bounded falloff avoids Chromium reusing a cached blur from a different shot.
  for(let i=12;i>0;i--){
   const margin=i*(2.2+1.6*peak);
   bezel(683+2*margin,139+2*margin,17+margin,`rgba(250,15,40,${.027*(1-i/13)})`);
  }
  bezel(683,139,17,'#9b2838');
  bezel(678,134,15,grad(c.createLinearGradient(0,-67,0,67),['#050407','#19080e','#0f0509','#370d15']));
  for(let i=-60;i<=60;i+=4){c.fillStyle='#ef39520b';c.fillRect(-332,i,664,1)}
  glow(14);c.font='italic 900 60px Arial';c.fillStyle='#fff9f5';c.fillText(w.label,-194,4);
  c.font='700 76px monospace';c.fillStyle='#ff546d';c.fillText(fmtVal(w.knob,v),111,4,419);c.restore();
  for(let i=0;i<53;i++){
   const x=(i*173+t*(9+i%4*11))%1080,y=(i*311+5760-t*(17+i%5*7))%1920,r=2+(i*13)%14;
   disc(r,fade(x,y,r,'rgba(255,204,205,'+(.09+.07*Math.sin(t*1.3+i)+peak*.046)+')','#ffd7d700'),x,y);
  }
  return a;
 }

 // ---- intro (0 – bar 1.75). Static smoke textures and fracture geometry are baked once.
 let in2,inLogo,inSmoke,inHalo;
 const inShards=[],inDust=[];
 function buildIntro(){
  const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  in2=canvas(1080,1920);in2.id='intro2';in2.style.cssText='position:absolute;inset:0;pointer-events:none';
  inLogo=new Image();inLogo.hidden=true;inLogo.src='logo_emblem.png';
  ov.insertBefore(inLogo,flash);ov.insertBefore(in2,flash);
  let seed=127;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  // Domain-warped, backlit haze. Blend two independent moving scales during playback.
  const N=448,field=Float32Array.from({length:65536},()=>rnd()-.5);
  const smooth=u=>u*u*(3-2*u);
  function noise(x,y){
   const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j);
   const p=(u,v)=>field[(u&255)+256*(v&255)];
   return lerp(lerp(p(i,j),p(i+1,j),a),lerp(p(i,j+1),p(i+1,j+1),a),b);
  }
  inSmoke=canvas(N,N);const c=inSmoke.getContext('2d'),img=c.createImageData(N,N);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const u=x/N-.5,v=y/N-.5,i=4*(y*N+x);
   let X=u*7+noise(u*8,v*8)+.38*noise(u*18,v*18),Y=v*7+noise(v*9,u*9);
   let f=0;for(let a=.73;a>.02;a*=.63){f+=a*noise(X,Y);X=X*2+9;Y=Y*2+7}
   const l=clamp(1-2.1*Math.hypot(u,v),0,1)**1.6*clamp(.65+f+.3*Math.cos(14*f),0,1);
   img.data.set([226,17,20,255*l],i);
  }
  c.putImageData(img,0,0);
  for(let i=0;i<370;i++)inDust.push({q:rnd()*6.283,r:rnd(),s:rnd(),l:rnd(),b:rnd()});
  // Interlocking triangles, sampled from the actual emblem, with independent spin and depth.
  const X=17,Y=14,P=[];
  for(let j=0;j<=Y;j++)for(let i=0;i<=X;i++){
   P.push([(i+(i%X?(rnd()-.5)*.8:0))/X*800-400,(j+(j%Y?(rnd()-.5)*.8:0))/Y*662-331]);
  }
  function facet(A,B,C){
   const x=(A[0]+B[0]+C[0])/3,y=(A[1]+B[1]+C[1])/3,q=Math.atan2(y,x)+rnd()*.45-.225;
   const path=new Path2D();path.moveTo(...A);path.lineTo(...B);path.lineTo(...C);path.closePath();
   const v=65+rnd()*640;
   inShards.push({x,y,path,vx:Math.cos(q)*v,vy:Math.sin(q)*v,spin:11*rnd()-5,tilt:13*rnd()-6,z:rnd()*1.3,glint:rnd()});
  }
  for(let j=0;j<Y;j++)for(let i=0;i<X;i++){
   const k=i+j*(X+1),a=P[k],b=P[k+1],d=P[k+X+1],e=P[k+X+2];
   if(rnd()<.5){facet(a,b,d);facet(d,b,e)}else{facet(a,b,e);facet(a,e,d)}
  }
  inShards.sort((a,b)=>a.z-b.z);
 }
 function updateIntro(t){
  if(t>=2.55){in2.style.display='none';return 1-ease(clamp((t-2.55)/.13,0,1))}
  in2.style.display='';
  const c=in2.getContext('2d'),{peak,phase}=beatAt(t),pulseOnBeat=Math.exp(-phase*6);
  const sat=x=>clamp(x,0,1),ramp=(x,y)=>ease(sat((t-x)/(y-x)));
  const pulse=(time,rise,fall)=>Math.exp(-Math.abs(t-time)/(t<time?rise:fall));
  const ch=sat(t/.75),ignite=pulse(.75,.032,.112),bloom=pulse(1.5,.045,.099),breakup=pulse(2.25,.04,.062);
  const u=sat((t-2.25)/.29),wipe=ramp(2.455,2.533);
  const energy=.055+.32*ch+(.17*peak+.075*pulseOnBeat)*(.29+.71*ch)+.23*bloom+.50*ignite+.46*breakup+.48*wipe;
  c.fillStyle='#060204';c.fillRect(0,0,1080,1920);
  c.save();c.translate(540,907);c.globalCompositeOperation='lighter';
  function light(w,h,color,amt,x=0,y=0){
   if(amt<.002)return;
   c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha=sat(amt);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,color);g.addColorStop(.28,color+'88');g.addColorStop(1,color+'00');
   c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  for(let j=0;j<2;j++){
   c.save();c.rotate(j?1.7-t*.095:t*.16);
   const s=(j?2170:1670)*(1+t*.075+.2*u);
   c.globalAlpha=sat(energy*(j?.66:.95));c.drawImage(inSmoke,-s/2,-s/2-60*t,s,s);c.restore();
  }
  light(795,810,'#f10911',energy*.8);
  const dose=.32+ch*.4+pulseOnBeat*.17,focus=1-ramp(.7,.95);
  for(const [i,d] of inDust.entries()){
   c.save();c.rotate(d.q+t*.06);
   if(i<110){
    const len=385+d.r*720,wd=10+d.l*100;
    const g=c.createLinearGradient(0,0,len,0);
    g.addColorStop(0,'#ff1828');g.addColorStop(.42,'#d50c17a0');g.addColorStop(1,'#93000600');
    c.globalAlpha=sat(energy*(.018+d.b*.097));c.fillStyle=g;c.beginPath();c.moveTo(0,0);
    c.lineTo(len,-wd);c.lineTo(len,wd);c.fill();
   }
   const k=(d.r-t*(.52+d.s*.78)+5)%1,rad=focus>0?60+1000*k:180+((d.r*1000+t*(45+d.s*170))%920)+u*d.s*500;
   const size=1+d.l**7*6;
   c.globalAlpha=sat(dose*(.12+d.b*.88)*(.35+focus*1.25+.55*u)*Math.sin(Math.PI*(focus>0?k:d.r)));
   c.fillStyle=i%7?'#ff1a1b':'#ffa491';
   c.fillRect(rad,0,size+(195*d.l**4+10)*(focus+u*.88),.6+size*.35);
   if(d.s>.91){c.beginPath();c.arc(rad,0,4+d.b*22,0,Math.PI*2);c.globalAlpha*=.14;c.fill()}
   c.restore();
  }
  const fire=ignite+.63*bloom+breakup+.81*wipe;
  light(450+fire*420,470+fire*420,'#ff241e',energy*.81+fire);
  light(680,6,'#ff4a42',.58*focus+fire*.22+.09);
  light(160+120*ch,100+90*ch,'#ff0404',focus+fire);
  light(7+ch*11+fire*180,7+ch*11+fire*180,'#fff2e4',.55+focus*.42+fire);
  if(t>=.75&&inLogo.naturalWidth){
   if(!inHalo){
    inHalo=document.createElement('canvas');inHalo.width=512;inHalo.height=444;
    const b=inHalo.getContext('2d');b.filter='blur(12px)';b.drawImage(inLogo,56,56,400,331);
    b.filter='none';b.globalCompositeOperation='source-in';b.fillStyle='#ff4945';b.fillRect(0,0,512,444);
   }
   const zoom=.954+.27*ignite+.044*(t-.75)+.022*pulseOnBeat+.046*bloom;
   c.save();c.scale(zoom,zoom);
   c.globalAlpha=sat((.74+energy*.4)*(1-u*5));c.drawImage(inHalo,-512,-444,1024,888);
   c.globalAlpha=1;
   if(t<2.25){
    c.globalCompositeOperation='source-over';c.globalAlpha=sat(.71+peak*.15+ignite*.3+bloom*.33);
    c.drawImage(inLogo,-400,-331,800,662);
    c.globalCompositeOperation='lighter';c.globalAlpha=1;
    light(172,267,'#ff6054',.4,-585+(t-.75)*810,0);
   }else{
    c.globalCompositeOperation='source-over';
    for(const f of inShards){
     const depth=1-f.z*u;if(depth<=.11)continue;
     const x=(f.x+f.vx*u)/depth,y=(f.y+f.vy*u+82*u*u)/depth;
     if(Math.abs(x)>600+63/depth||Math.abs(y)>1040+63/depth)continue;
     const rot=u*f.tilt,shine=Math.max(0,Math.cos(rot*2+8*f.glint))**7;
     c.save();c.translate(x,y);c.rotate(f.spin*u);c.scale(Math.cos(rot)/depth,1/depth);c.translate(-f.x,-f.y);
     c.globalAlpha=sat(.055+u*1.6)*(.32+.6*f.glint);c.fillStyle=shine>.67?'#ff4e3b':'#79080a';c.fill(f.path);
     c.globalAlpha=sat(.94-u*.74);c.clip(f.path);c.drawImage(inLogo,-400,-331,800,662);
     c.globalCompositeOperation="lighter";c.globalAlpha=sat(u*1.8)*(.3+shine*.62);c.fillStyle="#ce1310";c.fill(f.path);
     c.globalAlpha=sat(.25+u+shine);c.strokeStyle=shine>.4?'#ffc9a9':'#ff2b24';c.lineWidth=1+2*shine;c.stroke(f.path);
     c.restore();
    }
   }
   c.restore();
   light(560,560,'#ff9b80',fire*.7);
   const textAlpha=ramp(.795,.965)*(1-ramp(2.15,2.25));
   if(textAlpha>0){
    c.save();c.globalAlpha=textAlpha;c.textAlign='center';c.shadowColor='#ff1321';c.shadowBlur=22;
    c.font='900 45px Arial';c.letterSpacing='10px';c.fillStyle='#fff7f2';c.fillText('RADICAL RECORDS',5,1390-907);
    c.font='bold 33px Arial';c.letterSpacing='17px';c.fillStyle='#ffaba9';c.fillText('PRESENTA',8,1453-907);c.restore();
   }
  }
  light(1050,1390,'#fff5ed',wipe);
  c.restore();
  return Math.max(wipe,.125*ignite,.054*bloom,.12*breakup);
 }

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
 function updateExplode(t){const b=D.bar,t0=b*2-.45,t1=b*2;if(t<t0||t>=t1||!window.__shots){if(exp)exp.style.opacity=0;return 0}
  if(!exp)buildExplode();const k=(t-t0)/(t1-t0),e=ease(k);
  exp.querySelector('.ew').style.transform=`translateZ(${(-350*(1-e)).toFixed(1)}px) rotateX(${(56*(1-e)).toFixed(2)}deg) rotateZ(${(-26*(1-e)).toFixed(2)}deg) rotateY(${(10*(1-e)).toFixed(2)}deg)`;
  expLayers.forEach(L=>{L.el.style.transform=`translate3d(${(L.dx*(1-e)).toFixed(1)}px,${(L.dy*(1-e)).toFixed(1)}px,${(L.base+L.z*(1-e)).toFixed(1)}px)`});
  const op=clamp(k/.08,0,1)*(1-clamp((k-.86)/.14,0,1));exp.style.opacity=op.toFixed(3);return op}
 // ---- 2 · Circuit board. Travel along the traces on the whoosh, reach the IC on the kick.
 let pcb=null;
 const pcbWins=[{s:6,target:'FILTER',side:1},{s:18,target:'DIST',side:-1}];
 function buildPcb(){
  pcb=document.createElement('canvas');
  pcb.id='pcb';pcb.width=1080;pcb.height=1920;
  pcb.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
  // During the second riser the tunnel hands off to this plane.
  const tunnel=ov.querySelector('#tun');
  ov.insertBefore(pcb,tunnel?tunnel.nextSibling:ov.firstChild);
 }
 function updatePcb(t){
  const whoosh=.45;
  const w=pcbWins.find(k=>t>=D.bar*k.s-whoosh&&t<D.bar*k.s+D.beat);
  if(!w){if(pcb)pcb.style.opacity='0';return 0}
  if(!pcb)buildPcb();
  const dt=t-w.s*D.bar, {kick,peak}=beatAt(t);
  const smooth=u=>ease(clamp(u,0,1));
  const approach=clamp(1+dt/whoosh,0,1), exit=clamp(dt/D.beat,0,1);
  const op=smooth((dt+whoosh)/.14)*(1-smooth((exit-.53)/.47));
  pcb.style.opacity=op.toFixed(4);
  if(!op)return 0;
  const g=pcb.getContext('2d',{alpha:false});
  const red='#ff1f3a', white='#ffe4e9';
  // Rotate about the IC and pitch down as the lens clears the last row of solder pads.
  const a=w.side*(.36-.51*approach-.21*exit);
  const pitch=.31+.44*approach+.17*exit;
  const sin=Math.sin(a),cos=Math.cos(a),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const aim=-5.4*(1-approach)**2+.38*exit;
  const distance=6.9-1.68*approach-.73*exit-1.85*exit**4-.07*kick;
  const lens=1090;
  const project=(x,y,z=0)=>{
   const depth=x*sin+(y-aim)*cos;
   const scale=lens/Math.max(.25,distance+cp*depth-sp*(z-.68));
   return [540+(x*cos-(y-aim)*sin)*scale,945-(depth*sp+(z-.68)*cp)*scale];
  };
  function path(vertices,color,width=0){
   g.beginPath();
   vertices.forEach((v,i)=>{const [x,y]=project(...v);if(!i)g.moveTo(x,y);else g.lineTo(x,y)});
   if(width){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
   else{g.closePath();g.fillStyle=color;g.fill()}
  }
  function rect(x,y,z,w,h,color){
   const u=w/2,v=h/2;
   path([[x-u,y-v,z],[x+u,y-v,z],[x+u,y+v,z],[x-u,y+v,z]],color);
  }
  function gradient(from,to,colors){
   const gs=g.createLinearGradient(...project(...from),...project(...to));
   colors.forEach((c,i)=>gs.addColorStop(i/(colors.length-1),c));
   return gs;
  }
  function glow(pos,r,h,color,power){
   g.save();g.globalCompositeOperation='lighter';g.globalAlpha=clamp(power,0,1);
   g.translate(...pos);g.scale(r,h);
   const spot=g.createRadialGradient(0,0,0,0,0,1);
   spot.addColorStop(0,color);spot.addColorStop(.33,color+'80');spot.addColorStop(1,color+'00');
   g.fillStyle=spot;g.fillRect(-1,-1,2,2);g.restore();
  }
  function block(x,y,z,w,h,d,face,edge){
   const l=x-w/2,r=x+w/2,f=y-h/2,b=y+h/2;
   const side=sin>0?l:r;
   path([[l,f,z],[r,f,z],[r,f,z+d],[l,f,z+d]],edge);
   path([[side,f,z],[side,b,z],[side,b,z+d],[side,f,z+d]],'#200d16');
   rect(x,y,z+d,w,h,face);
  }

  g.fillStyle='#0c060b';g.fillRect(0,0,1080,1920);
  g.lineJoin='round';g.lineCap='round';
  // Ground plane, auxiliary packages and termination pads in the distance.
  const horizon=945-lens*sp/cp;
  glow([540,horizon+150],1160,780,red,.34+peak*.25);
  for(let i=0;i<48;i++){
   const x=(i%8-3.5)*1.76,y=4.4+Math.floor(i/8)*2.12;
   block(x,y,0,1.28,1.13,.14+(i*17%7)*.07,'#34161e','#150a12');
   for(let j=-3;j<=3;j++)rect(x+j*.15,y-.62,.02,.081,.19,'#9b6163');
  }
  for(const s of [-1,1]){
   for(let i=0;i<29;i++){
    const x=s*(2.34+i%3*.62),y=-8+i*.4;
    rect(x,y,.04,.39,.18,i%5?'#5c3640':'#b64449');
    rect(x,y,.045,.24,.20,'#170e17');
   }
   for(let i=0;i<14;i++){
    const y=(i-6.5)*.167;
    const route=[[s*1.76,y],[s*2.18,y],[s*2.65,y+Math.sign(y)*.47],[s*5.7,y+Math.sign(y)*.47]];
    path(route,'#21070e',13);path(route,i%4?'#a43345':'#ff5166',3);
   }
  }
  const ignition=dt>=0?1:0;
  const voltage=.47+.33*peak+.2*kick;
  // Parallel bus from OSC to the destination. Travel uses the same piecewise path as the copper.
  for(let i=-8.5;i<=8.5;i++){
   const x=i*.164,offset=w.side*1.48,joint=-4.71-i*w.side*.078;
   const wire=y=>[x+offset*clamp((joint-y)/1.48,0,1),y,.015];
   const route=[wire(-11),wire(joint-1.48),wire(joint),wire(-1.27)];
   const pinY=-5.87+4.35*approach;
   const lead=wire(pinY);
   const lit=[wire(-11),...route.slice(1,3).filter(p=>p[1]<pinY),lead];
   const hot=Math.abs(i)<1||i%4===.5||i%3===-1.5;
   path(route,'#401321',14);path(route,'#8e3841',5.5);
   path(lit,hot?'#ff1738':'#b81e35',5+2*peak);
   if(hot){
    path(lit,'#ff314c47',18);path(lit,white,2);
    glow(project(...lead),66,55,red,voltage);
   }
   path([[x,1.22],[x,2.4],[x-offset,3.88],[x-offset,7]],ignition?'#ff3045':'#92243a',4);
  }
  glow(project(0,-1.62),680,230,red,.26+.36*kick);
  // Bent nickel leads with a separate contact, fold and top highlight.
  function pin(x,y,dx,dy){
   const p=(u,v,h)=>[x+u*dx+v*dy,y+u*dy-v*dx,h];
   const profile=[[0,.29],[.08,.29],[.115,.26],[.21,.08],[.25,.04],[.36,.04],[.38,.012]];
   const metals=['#efd5da','#fff8ec','#6e4954','#be6571','#edc7cc','#54414a'];
   for(let i=0;i<profile.length-1;i++){
    const [u,h]=profile[i],[v,k]=profile[i+1];
    path([p(u,-.047,h),p(u,.047,h),p(v,.047,k),p(v,-.047,k)],metals[i]);
    path([p(u,.034,h),p(v,.034,k)],'#ff8192',1.8);
   }
  }
  function chip(x,y,label,live){
   rect(x,y,0,3.95,3.17,'#060207bb');
   for(const s of [-1,1]){
    for(let i=-8.5;i<=8.5;i++)pin(x+i*.164,y+s*1.26,0,s);
    for(let i=-6.5;i<=6.5;i++)pin(x+s*1.59,y+i*.167,s,0);
   }
   const edge=gradient([x-1.6,y-1.26],[x+1.6,y-1.26],['#19101b','#6c3a45','#150d13','#341a23']);
   block(x,y,.06,3.18,2.52,.23,'#0c090f',edge);
   block(x,y,.29,3.19,2.53,.036,'#830d20',live?red:'#7e1420');
   block(x,y,.326,3.18,2.52,.25,'#4a2d37',edge);
   const spec=gradient([x-1.6,y-1],[x+1.6,y+.5],['#42242b','#ffbec8','#49282e','#ffd5d1','#8a2530']);
   block(x,y,.576,3.08,2.44,.04,spec,'#b17f85');
   const pos=x-1.37+1.51*(approach+exit);
   const face=gradient([pos-2.2,y-.64],[pos+1.64,y+.66],['#08070c','#140e16','#281923','#120d14','#08070c']);
   block(x,y,.616,3.02,2.38,.062,face,'#351420');
   for(const sx of [-1,1])for(const sy of [-1,1]){
    const corner=(u,v)=>[x+sx*u,y+sy*v,.682];
    path([corner(1.05,.99),corner(1.33,.99),corner(1.33,.69)],live?red:'#883442',4);
   }
   // Tangent-plane label plus the filter response or the clipped waveform.
   const [px,py]=project(x,y,.684),[rx,ry]=project(x+.025,y,.684),[ux,uy]=project(x,y+.025,.684);
   g.save();g.transform((rx-px)/5,(ry-py)/5,(px-ux)/5,(py-uy)/5,px,py);
   g.textAlign='center';g.textBaseline='middle';g.font='900 105px Arial, sans-serif';
   g.fillStyle=live?'#fff7f9':'#d9b8bf';
   if(live){g.shadowColor=red;g.shadowBlur=18}
   g.fillText(label,0,6);g.restore();
   const wave=label==='FILTER'?[[-.52,0],[-.35,0],[-.16,.045],[-.026,.167],[.094,-.093],[.52,-.093]]:
     [[-.52,0],[-.31,0],[-.26,.105],[-.05,.105],[.02,-.1],[.22,-.1],[.28,0],[.52,0]];
   const icon=wave.map(([u,v])=>[x+u,y+.57+v,.684]);
   path(icon,'#ff153f49',16);path(icon,live?'#ff9b9f':red,4);
   for(let i=0;i<56;i++){
    rect(x+(i-27.5)*.034,y-.67,.684,.021,.095,live&&i<56*voltage?'#ff4057':'#4c1823');
   }
  }
  // The launch chip leaves the bottom of frame as the camera crosses its pins.
  if(project(w.side*1.48,-5.58,.69)[1]<2200)chip(w.side*1.48,-7.3,'OSC',true);
  chip(0,0,w.target,ignition);
  if(ignition){
   const pos=project(0,-1.47,.24);
   glow(pos,870,26,'#ff7682',.78*kick);
   glow(pos,320,155,red,.8*kick);
   for(let i=0;i<24;i++){
    const angle=i*2.39996,travel=exit*(.6+(i*11%13)/10);
    glow(project(Math.sin(angle)*travel,-1.44+Math.cos(angle)*travel,travel*.94),7,8,white,1-exit);
   }
  }
  // Fade peripheral detail into the red haze instead of applying a full-page blur.
  const fog=g.createLinearGradient(0,0,0,1920);
  for(const [at,color] of [[0,'#060206fd'],[.22,'#1c030bd9'],[.45,'#72071718'],[.62,'#00000000'],[1,'#070208ef']])fog.addColorStop(at,color);
  g.fillStyle=fog;g.fillRect(0,0,1080,1920);
  glow([540,656],940,506,red,.083+.16*peak);
  return op;
 }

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
 function updateSig(t){const b=D.bar;let w=null;for(const s of [14,22]){const t0=b*s-.45,t1=b*s+D.beat;if(t>=t0&&t<t1)w={t0,t1}}if(!w){if(sig)sig.style.opacity=0;return 0}if(!sig)buildSig();
  const u=(t-w.t0)/(w.t1-w.t0),pr=ease(clamp(u/.8,0,1));const op=clamp(u/.1,0,1)*(1-clamp((u-.85)/.15,0,1));sig.style.opacity=op.toFixed(3);
  sigLit.style.strokeWidth=8+8*beatAt(t).peak;
  sigLit.style.strokeDasharray=`${(sigLen*pr).toFixed(0)} ${sigLen}`;const pt=sigLit.getPointAtLength(sigLen*pr);sigHead.setAttribute('cx',pt.x);sigHead.setAttribute('cy',pt.y);
  sigNodes.forEach(n=>{const on=pr>=n.at-1e-3;n.el.setAttribute('fill',on?'#ff3a55':'#401018');n.el.setAttribute('r',on?22:16);n.el.setAttribute('filter',on?'url(#sg)':'')});return op}
 // Backlight is drawn at half resolution. The waveform trails are previous PCM
 // windows, never the contents of the canvas left by a previous frame.
 let studio,grain,glass;
 const dust=[],focusPlanes=[];
 function buildStudio(){
  const surface=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
  const bg=document.getElementById('bg');
  studio=surface(540,960).getContext('2d',{alpha:false});
  bg.appendChild(studio.canvas);
  let seed=83241;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let i=0;i<200;i++)dust.push({x:rnd(),y:rnd(),phase:6.28*rnd(),z:rnd(),r:rnd()});
  const tile=surface(208,208),g=tile.getContext('2d'),noise=g.createImageData(208,208);
  for(let i=0;i<noise.data.length;i+=4){
   noise.data.fill(rnd()>.5?255:0,i,i+3);
   noise.data[i+3]=rnd()*3.5;
  }
  g.putImageData(noise,0,0);
  grain=ov.querySelector('.grain');
  grain.style.backgroundImage=`url(${tile.toDataURL()})`;
  glass=surface(1080,750);
  const c=glass.getContext('2d');
  for(let i=0;i<700;i++){
   c.fillStyle=`rgba(255,215,203,${rnd()*.22})`;
   c.fillRect(rnd()*1080,rnd()*750,.5+rnd(),.5+rnd());
  }
  for(const [x,y,a] of [[152,271,.5],[769,315,-.6],[902,545,.48]]){
   c.save();c.translate(x,y);c.rotate(a);c.scale(1,1.52);
   c.strokeStyle='#ffdad00e';c.lineWidth=.68;
   for(let j=1;j<26;j++){
    c.beginPath();c.arc(j*.21,0,j*1.25,1.5+rnd(),4+rnd()*2);c.stroke();
   }
   c.restore();
  }
  sheenEl.appendChild(glass);
  // Focal distance is measured from the projected centre of each module.
  for(const el of document.querySelectorAll('#instrument .panel, #instrument header, .toolbar, .performance')){
   const r=el.getBoundingClientRect();
   focusPlanes.push({el,x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height});
  }
 }
 function updateStudio(t,camState,beat,fall){
  const c=studio,{peak,kick,scope}=beat;
  const rise=progress(t,24,27)*(t<27);
  const energy=.35+.44*peak+.36*kick+.18*rise;
  const light=(x,y,w,h,rgb,opacity)=>{
   c.save();c.translate(x,y);c.scale(w,h);
   const g=c.createRadialGradient(0,0,0,0,0,1);
   g.addColorStop(0,rgb);g.addColorStop(1,rgb+'00');
   c.globalAlpha=clamp(opacity,0,1);c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  };
  c.fillStyle='#070206';c.fillRect(0,0,540,960);c.save();
  c.globalCompositeOperation='lighter';
  c.translate(0,fall*430);
  light(270,385,490,465,'#aa0214',.43*energy);
  light(270,596,360,198,'#ff1117',.47*energy);
  // Sweeping fans and a receding grid in the same perspective as the case.
  for(let i=-2;i<=2;i++){
   c.save();c.translate(270+i*93,455);
   c.rotate(i*.245+.29*Math.sin(t*.74+i*.9)-camState.ry*.005);
   light(0,-258,32+i*3,500,'#ed1829',(.11+.12*Math.cos(i+t)**2)*energy);
   light(0,-206,4,375,'#ff1925',.12*energy);
   c.restore();
  }
  c.save();c.beginPath();
  const vanish=270-camState.ry*2;
  for(let x=-900;x<1500;x+=87){c.moveTo(vanish,549);c.lineTo(x,932)}
  for(let i=0;i<23;i++){
   const y=550+Math.pow(1.19,i)*7;
   c.moveTo(0,y);c.lineTo(540,y);
  }
  c.strokeStyle='#f11b30';c.globalAlpha=.17*energy;c.lineWidth=.7;c.stroke();c.restore();
  // Rotate a stack of oscilloscope traces about the vertical axis and project them.
  const yaw=camState.ry*.013;
  for(let j=10;j>=0;j--){
   const waveform=j?scopeAt(t-j*2/referenceRate)[2]:scope;
   c.beginPath();
   for(let i=0;i<waveform.length;i+=j?3:1){
    const x=(i/255-.5)*660,z=j*34+x*Math.sin(yaw),scale=710/(710+z);
    const X=270+(x*Math.cos(yaw)-j*34*Math.sin(yaw))*scale;
    const Y=94+(151-waveform[i]*190+camState.rx*1.4)*scale;
    if(i===0)c.moveTo(X,Y);else c.lineTo(X,Y);
   }
   const trace=(width,alpha,color)=>{
    c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=clamp(alpha*energy,0,1);c.stroke();
   };
   if(j===0){
    trace(12,.1,'#fb0020');trace(4,.48,'#ff0926');trace(1.2,.89,'#ffb1b8');
   }else trace(.85,.46*(1-j/12),'#fc1231');
  }
  c.globalAlpha=1;
  for(const p of dust){
   const x=p.x*620-40+12*Math.sin(t*p.z+p.phase)-camState.ry*p.z;
   const y=((p.y*1060-t*(6+p.z*23)+2120)%1060)-50-(16+44*p.z)*kick;
   const size=.25+1.54*p.z*p.z;
   const opacity=(.31+.22*Math.sin(t*2+p.phase)+.25*kick)*(.35+peak);
   if(p.r>.84)light(x,y,size*6,size*6,'#ff3335',opacity*.56);
   c.fillStyle=p.r>.8?'#ffd3c6':'#ff2032';
   c.globalAlpha=clamp(opacity,0,1);
   c.fillRect(x,y,size,size*(1+5*kick+4*rise));
  }
  c.restore();
  const rim=document.querySelector('#chassis .rim');
  rim.style.opacity=clamp(.19+energy*.72,0,1);
  sheenEl.firstChild.style.left=(((t*27)%180)-50)+'%';
  sheenEl.style.opacity=.43+peak*.47;
  for(const plane of focusPlanes){
   const dx=Math.max(0,Math.abs(plane.x-camState.cx)-plane.w/2);
   const dy=Math.max(0,Math.abs(plane.y-camState.cy)-plane.h/2);
   const blur=progress(camState.z,1.48,2.4)*progress(Math.hypot(dx,dy),26,230)*2;
   plane.el.style.filter=blur<.25?'':`blur(${Math.round(blur*4)/4}px)`;
  }
 }
 const pitch=D.ramps.findLast(r=>r.id==='coarse1');
 const pitchFall=t=>t<pitch.t0?0:progress(valuesAt(t).v[pitch.id],pitch.from,pitch.to);
 function keysAt(t){
  const on=new Set();
  for(const n of active(t)){
   let note=n.n;
   if(t>=22*D.bar&&t<26*D.bar)note=48+note%12+(n.t>=24*D.bar?12:0);
   while(note<48)note+=12;
   while(note>71)note-=12;
   on.add(note);
  }
  for(const el of document.querySelectorAll('.hit'))el.classList.remove('hit');
  for(const k of hits){
   if(t<k.t||t>=k.t+(k.silent?.085:.18))continue;
   const el=document.querySelector(k.sel);
   if(el.classList.contains('key'))on.add(+el.dataset.note);
   else el.classList.add('hit');
  }
  for(const el of document.querySelectorAll('.key'))el.classList.toggle('on',on.has(+el.dataset.note));
  document.getElementById('midi-led').classList.toggle('lit',D.notes.some(n=>t>=n.t&&t<n.t+.2));
 }
 function feedback(t,power,visibility){
  const g=document.getElementById('feedback').getContext('2d');
  g.clearRect(0,0,1080,1920);
  if(visibility<=0)return;
  g.save();g.globalCompositeOperation='lighter';
  for(const k of hits){
   const age=t-k.t,duration=k.silent?.16:.36;
   if(age<0||age>=duration)continue;
   // Project again for this view so sparks remain attached to moving controls.
   const point=kfStart(k),life=age/duration,amp=(1-life)*visibility;
   g.save();g.translate(point.x,point.y);
   g.globalAlpha=amp;g.lineWidth=3.5-life*2;
   g.beginPath();g.arc(0,0,(k.silent?12:19)+eOut(life)*(k.silent?25:49),0,Math.PI*2);
   g.strokeStyle='#ff2535';g.stroke();
   const led=g.createRadialGradient(0,0,0,0,0,48);
   led.addColorStop(0,'#ffe5be');led.addColorStop(.24,'#ff5534');led.addColorStop(1,'#ff130000');
   g.fillStyle=led;g.globalAlpha=amp*.64;g.fillRect(-48,-48,96,96);
   for(let j=0;j<(k.silent?7:16);j++){
    const a=2.4*j+k.t,r=(20+(j*37%83)*(1+power*.33))*life+17;
    g.fillStyle=j%3?'#ff3a27':'#ffb990';g.globalAlpha=amp;
    g.fillRect(r*Math.cos(a),r*Math.sin(a)+life*life*38,4,4);
   }
   g.restore();
  }
  g.restore();
 }
 function captionAt(t,visibility){
  const item=D.captions.find(f=>t>=f.t0&&t<f.t1);
  const a=item?t-item.t0:0,b=item?item.t1-t:0;
  const opacity=visibility*Math.min(eOut(a/.24),eOut(b/.24));
  capEl.style.opacity=ov.querySelector('#capbg').style.opacity=opacity;
  if(!opacity)return;
  const title=capEl.querySelector('.t'),sub=capEl.querySelector('.s');
  if(title.textContent!==item.title){
   title.textContent=item.title;sub.textContent=item.sub;
  }
  const enter=1-eOut(a/.32),skew=enter*Math.sin(171*a)*11;
  title.style.transform=`translate(${skew}px,${enter*45}px) scaleX(${Math.min(1,856/title.offsetWidth)})`;
  title.style.textShadow=a<.13?`${skew}px 0 #11e9ff,${-skew}px 0 #ff152e`:'';
  capEl.querySelector('.bar').style.width=eOut(a/.31)*150+'px';
  sub.style.opacity=eOut((a-.08)/.25);
  sub.style.transform=`translateY(${26*(1-eOut((a-.08)/.28))}px)`;
 }
 function moveCamera(t,c,beat,fall){
  const {kick}=beat;
  const whip=Math.sin(Math.PI*progress(t,8.55,9));
  const dive=Math.sin(Math.PI*progress(t,26.55,27));
  const slide=Math.sin(Math.PI*progress(t,20.55,21+D.beat));
  const glitch=(t-33)*referenceRate,offsets=[-1,.8,-.52,.23,0];
  const index=Math.floor(glitch);
  const split=glitch>=0&&glitch<4?lerp(offsets[index],offsets[index+1],glitch-index):0;
  const pull=1-eOut((t-15)/D.beat);
  const reveal=t>=15&&t<15+D.beat?pull:0;
  const wide=progress(t,39,39+D.beat);
  // The old shake was sampled above Nyquist. Use the equivalent lower
  // frequencies so the new in-between poses follow the same direction.
  const shake=2*Math.PI*referenceRate;
  const y=960-c.cy+Math.cos(t*(151-shake))*4*kick+475*ease(wide)+860*fall;
  const x=540-c.cx+Math.sin(t*(173-shake))*6*kick-465*whip+87*slide+split*44;
  const z=c.z*(1+.87*dive+.44*reveal-.13*wide);
  const yaw=c.ry+whip*23-31*slide+fall*18;
  cam.style.transformOrigin=`${c.cx}px ${c.cy}px`;
  cam.style.transform=`translate(${x}px,${y}px) rotateY(${yaw}deg) rotateX(${c.rx-40*fall}deg) rotateZ(${dive*12+split*3}deg) scale(${z},${z*(1+.48*fall)})`;
  // Use neither the kick shake nor the steady camera orbit to trigger aberration.
  const prev=camAt(Math.max(0,t-1/referenceRate)),cur=camAt(t);
  const speed=Math.hypot(cur.x-prev.x,cur.y-prev.y,360*(cur.z-prev.z));
  const fast=Math.max(progress(speed,48,141),Math.abs(split),whip,reveal);
  cam.style.filter=fast>.09?`blur(${(1.7*fast).toFixed(1)}px) drop-shadow(${8*fast}px 0 #02cfe269) drop-shadow(${-8*fast}px 0 #ff15368c)`:'';
 }
 function endCard(t,fall){
  const a=t-D.bar*26;
  outro.style.opacity=eOut(a/.48);
  if(a<0)return;
  // Keep the offer steady while the keyboard and light sources descend together.
  outro.style.transform=`translateY(${Math.round(157*ease(fall))}px)`;
  outro.querySelector('.logo').style.transform=`scale(${1+.17*(1-eOut(a/.29))})`;
  for(const el of outro.querySelectorAll('.cta,.url,.tag'))el.style.opacity=eOut((a-D.beat)/.24);
 }
 window.__promoFrame=async function(t){
  T=t;
  const beat=beatAt(t),c=camTransform(t),fall=pitchFall(t),f=frameAt(t);
  window.ingest(snapshot());keysAt(t);
  const ignition=updateIntro(t);
  if(t>=2.55&&t<3&&window.__shots&&!exp){
   buildExplode();
   await Promise.all([...exp.querySelectorAll('img')].map(img=>img.decode()));
  }
  const assembly=updateExplode(t),tunnel=updateTunnel(t),circuit=updatePcb(t);
  const cover=Math.max(t<2.55?1:0,assembly,tunnel,circuit);
  moveCamera(t,c,beat,fall);
  cam.style.opacity=(1-assembly)*(1-fall*.84);
  const pos=cursorAt(t),press=hits.some(k=>t>=k.t&&t<k.t+.1);
  cursorEl.style.transform=`translate(${pos.x-5}px,${pos.y-3}px) scale(${press?.78:1})`;
  const macro=updateMacro(t),visible=1-Math.max(cover,macro);
  const stage=document.getElementById('stage');
  stage.style.visibility=Math.max(tunnel,circuit,macro,Number(t<2.55))>=1?'hidden':'';
  if(!stage.style.visibility)updateStudio(t,c,beat,fall);
  updateSig(t);
  cursorEl.style.opacity=t<3||t>=39?0:1-cover;
  feedback(t,beat.peak,visible);
  captionAt(t,visible*(1-progress(macro,.06,.36)));
  const logo=ov.querySelector('#hdr');
  logo.style.opacity=t>=3&&t<39?visible*(1-progress(c.z,.94,1.23)):0;
  endCard(t,fall);
  // White on the tunnel exits, red on the assembly and signal transients.
  const impact=(at,d)=>t>=at?1-eOut((t-at)/d):0;
  const white=Math.max(ignition,.84*impact(15,.34),.75*impact(39,.4),.23*impact(40.5,.26));
  const red=Math.max(.31*impact(3,.34),.29*impact(21,.3),.19*impact(33,.18));
  flash.style.background=white>red?'#fff5f4':'#ff152a';
  flash.style.opacity=Math.max(white,red);
  // Hold a fine grain pattern for a sixteenth note. Full-strength white noise
  // on every frame spends most of the H.264 bitrate on otherwise quiet areas.
  const grainStep=Math.floor(4*f/(D.beat*D.fps));
  grain.style.backgroundPosition=`${(grainStep*83)%208}px ${(grainStep*37)%208}px`;
  await new Promise(requestAnimationFrame);return true;
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(build,300));else setTimeout(build,300);
})();
