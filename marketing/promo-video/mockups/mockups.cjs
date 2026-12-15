// Still mockups of five "more 3D / inside the plugin" ideas, built on the real promo scene (same server and overlay as capture.cjs).
// Usage: node mockups/mockups.cjs  -> mockups/idea-1..5.jpg
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const dir=path.resolve(__dirname,'..'),c=require(path.join(dir,'choreo.cjs')),root=path.resolve(dir,'..','..'),build=path.join(dir,'build');
const W=1080,H=1920,PORT=9781;
const data={fps:c.FPS,duration:c.DURATION,bar:c.BAR,beat:c.B,presets:c.presets,presetAt:c.presetAt,ramps:c.ramps,notes:c.notes,cursor:c.cursor,captions:c.captions,camera:c.camera,
 specs:c.specs,drums:c.drums.filter(d=>d.type==='kicksample').map(d=>d.t),meters:JSON.parse(fs.readFileSync(path.join(build,'meters.json'),'utf8'))};
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=(req.url||'/').split('?')[0];
 if(u==='/__promo.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(data))}
 if(u==='/__overlay.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(path.join(dir,'overlay.js')))}
 const f=path.resolve(root,'Web','.'+(u==='/'?'/index.html':u));if(!f.startsWith(path.join(root,'Web'))){res.writeHead(403);return res.end()}
 fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');
  if(u==='/'||u==='/index.html'){d=String(d).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'').replace('<script src="schema.js">','<script src="/__overlay.js"></script><script src="schema.js">')}res.end(d)})});
const B=c.BAR;
// each idea: time in the promo, then a function run in the page after __promoFrame(t)
const ideas=[
 {n:1,t:B*2.6,title:'1 · VISTA DESPIEZADA',sub:'El plugin se separa en capas y la cámara vuela entre ellas',
  shots:['.toolbar','.panel.filter','.panel.oscillators','#lfo1','#lfo2','#amp','#filter-env','.distortion','#keyboard'],
  fn:(shots)=>{const ov=document.getElementById('ov');const s=document.createElement('div');
   s.style.cssText='position:absolute;inset:0;perspective:1500px;perspective-origin:50% 42%;background:radial-gradient(ellipse 120% 60% at 50% 40%,#2a0912,#12060a 45%,#050307 80%);overflow:hidden';
   const ins=shots.ins;let h=`<div style="position:absolute;left:50%;top:47%;width:${ins.w}px;height:${ins.h}px;margin:${-ins.h/2}px 0 0 ${-ins.w/2}px;transform-style:preserve-3d;transform:translateZ(-500px) rotateX(46deg) rotateZ(-22deg) scale(1.05)">`;
   // base: circuit board and chassis
   h+=`<div style="position:absolute;inset:-20px;border-radius:20px;transform:translateZ(-120px);background:repeating-linear-gradient(90deg,rgba(255,40,70,.3) 0 2px,transparent 2px 44px),repeating-linear-gradient(0deg,rgba(255,40,70,.22) 0 2px,transparent 2px 36px),linear-gradient(135deg,#240810,#080304);box-shadow:0 0 120px rgba(255,31,58,.55),0 80px 140px #000"></div>`;
   h+=`<div style="position:absolute;inset:-6px;border-radius:16px;transform:translateZ(-40px);background:#0c0608;border:2px solid rgba(255,60,85,.6);box-shadow:0 0 40px rgba(255,31,58,.5)"></div>`;
   shots.list.forEach((x,i)=>{const z=40+(i%4)*45+i*8;
     h+=`<img src="${x.src}" style="position:absolute;left:${x.x-ins.x}px;top:${x.y-ins.y}px;width:${x.w}px;height:${x.h}px;transform:translateZ(${z}px);border-radius:10px;box-shadow:0 0 30px rgba(255,31,58,.55),0 30px 50px rgba(0,0,0,.85);outline:2px solid rgba(255,80,100,.7)">`;
     // light pillars between layers
     h+=`<div style="position:absolute;left:${x.x-ins.x+x.w/2-1}px;top:${x.y-ins.y+x.h/2}px;width:2px;height:${z+120}px;transform-origin:1px 0;transform:translateZ(-120px) rotateX(-90deg);background:linear-gradient(#ff1f3a,transparent);opacity:.7"></div>`});
   h+='</div>';s.innerHTML=h;ov.insertBefore(s,ov.firstChild);document.getElementById('cursor').style.opacity=0;
 }},
 {n:2,t:B*6.4,title:'2 · PLACA DE CIRCUITO POR DENTRO',sub:'Pistas que se encienden con el kick y con lo que toca el ratón',fn:()=>{
   const ov=document.getElementById('ov');const s=document.createElement('div');s.id='pcbscene';
   s.style.cssText='position:absolute;inset:0;perspective:1200px;background:radial-gradient(ellipse at 50% 30%,#2a0710,#050204 75%);overflow:hidden';
   let seed=5;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
   let svg='<svg width="2400" height="3200" viewBox="0 0 2400 3200" xmlns="http://www.w3.org/2000/svg"><defs><filter id="g"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><rect width="2400" height="3200" fill="#12050a"/>';
   for(let i=0;i<150;i++){let x=Math.round(rnd()*24)*100,y=Math.round(rnd()*32)*100;let d=`M${x} ${y}`;for(let k=0;k<4;k++){if(rnd()<.5)x+=Math.round((rnd()-.5)*8)*50;else y+=Math.round((rnd()-.5)*8)*50;d+=` L${x} ${y}`}
     svg+=`<path d="${d}" stroke="#5a1420" stroke-width="7" fill="none"/><circle cx="${x}" cy="${y}" r="11" fill="#2a0a10" stroke="#8a2a36" stroke-width="4"/>`}
   const chips=[['OSC 1',600,900],['OSC 2',1500,900],['FILTER',1050,1500],['AMP',600,2100],['DIST',1500,2100]];
   const live='M700 1000 L700 1250 L1150 1250 L1150 1500 M1150 1700 L1150 1900 L700 1900 L700 2100 M800 2200 L1350 2200 L1600 2200';
   svg+=`<path d="${live}" stroke="#ff1f3a" stroke-width="14" fill="none" filter="url(#g)"/><path d="${live}" stroke="#ffd0d6" stroke-width="4" fill="none"/>`;
   for(const [l,x,y] of chips){svg+=`<g><rect x="${x-180}" y="${y-110}" width="360" height="220" rx="12" fill="#0c0507" stroke="${l==='FILTER'?'#ff1f3a':'#5a1a24'}" stroke-width="6" ${l==='FILTER'?'filter="url(#g)"':''}/>`;
     for(let k=0;k<8;k++){svg+=`<rect x="${x-160+k*44}" y="${y-140}" width="18" height="30" fill="#b8a0a4"/><rect x="${x-160+k*44}" y="${y+110}" width="18" height="30" fill="#b8a0a4"/>`}
     svg+=`<text x="${x}" y="${y+22}" font-family="Arial Black,Arial" font-weight="900" font-size="64" fill="${l==='FILTER'?'#ff4a62':'#d8c0c4'}" text-anchor="middle">${l}</text><text x="${x}" y="${y+70}" font-family="Arial" font-size="26" fill="#8a6a70" text-anchor="middle">RR-KRK ${l.length}03</text></g>`}
   svg+='<circle cx="1150" cy="1250" r="26" fill="#fff" filter="url(#g)"/></svg>';
   s.innerHTML=`<div style="position:absolute;left:50%;top:50%;width:2400px;height:3200px;margin:-1600px 0 0 -1200px;transform:translateZ(-700px) rotateX(52deg) rotateZ(-14deg);transform-origin:50% 50%">${svg}</div>
    <div style="position:absolute;left:-10%;right:-10%;top:0;height:22%;background:linear-gradient(#050204,transparent)"></div>`;
   ov.insertBefore(s,ov.firstChild);
 }},
 {n:3,t:B*10.05,title:'3 · SEGUIR LA SEÑAL',sub:'Un rayo recorre OSC → FM → FILTER → AMP → DIST y la cámara va detrás',fn:()=>{
   const cam=document.getElementById('cam');cam.style.filter='none';
   const pts=['#osc1','#osc2','.panel.filter','#amp','.distortion'].map(s=>{const e=document.querySelector(s);const p=cam.style.transform;cam.style.transform='none';const r=e.getBoundingClientRect();cam.style.transform=p;return [r.left+r.width/2,r.top+r.height/2]});
   const ns='http://www.w3.org/2000/svg';const svg=document.createElementNS(ns,'svg');svg.setAttribute('width',W);svg.setAttribute('height',H);svg.style.cssText='position:absolute;left:0;top:0;transform:translateZ(40px);overflow:visible';
   const d='M'+pts.map(p=>p.join(' ')).join(' L');
   svg.innerHTML=`<defs><filter id="gl"><feGaussianBlur stdDeviation="10" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><linearGradient id="tr" gradientUnits="userSpaceOnUse" x1="${pts[0][0]}" y1="${pts[0][1]}" x2="${pts[3][0]}" y2="${pts[3][1]}"><stop offset="0" stop-color="#ff1f3a" stop-opacity="0"/><stop offset="1" stop-color="#ff4a62"/></linearGradient></defs>
    <path d="${d}" stroke="#ff1f3a" stroke-opacity=".25" stroke-width="6" fill="none" stroke-dasharray="14 12"/>
    <path d="M${pts.slice(0,4).map(p=>p.join(' ')).join(' L')}" stroke="url(#tr)" stroke-width="16" fill="none" filter="url(#gl)" stroke-linecap="round"/>
    ${pts.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="${i===3?30:14}" fill="${i<=3?'#ff3a55':'#401018'}" ${i<=3?'filter="url(#gl)"':''}/>`).join('')}
    <circle cx="${pts[3][0]}" cy="${pts[3][1]}" r="14" fill="#fff"/>`;
   cam.appendChild(svg);const h=pts[3];
   cam.style.transformOrigin=`${h[0]}px ${h[1]}px`;cam.style.transform=`translate(${540-h[0]}px,${1000-h[1]}px) rotateX(48deg) rotateY(-22deg) rotateZ(-10deg) scale(2.1)`;
   const ins=document.getElementById('instrument');ins.style.webkitBoxReflect='none';
 }},
 {n:4,t:B*7.0,title:'4 · MANDOS EN MACRO',sub:'Knobs con grosor real, cámara a ras del panel y fondo desenfocado',fn:()=>{
   const cam=document.getElementById('cam');const e=document.querySelector('[data-knob=cut] canvas');const p=cam.style.transform;cam.style.transform='none';const r=e.getBoundingClientRect();cam.style.transform=p;
   const kx=r.left+r.width/2,ky=r.top+r.height/2;cam.style.transformOrigin=`${kx}px ${ky}px`;cam.style.transform=`translate(${540-kx}px,${1050-ky}px) rotateX(58deg) rotateZ(-12deg) scale(4.2)`;cam.style.filter='blur(7px) brightness(.8)';
   const ov=document.getElementById('ov');const k=document.createElement('div');k.style.cssText='position:absolute;left:540px;top:900px;perspective:1400px';
   let h='<div style="position:absolute;transform-style:preserve-3d;transform:rotateX(58deg) rotateZ(-12deg)">';
   const R=230;for(let i=0;i<46;i++){const z=i*3;const top=i===45;
     h+=`<div style="position:absolute;left:${-R}px;top:${-R}px;width:${2*R}px;height:${2*R}px;border-radius:50%;transform:translateZ(${z}px);${top?
       'background:radial-gradient(circle at 38% 32%,#5a5458 0,#2a2629 30%,#141214 60%,#0a090a 100%),conic-gradient(#222,#555,#222,#666,#222);box-shadow:inset 0 0 0 10px #1a1719,inset 0 0 40px rgba(0,0,0,.9)':
       `background:repeating-conic-gradient(#1b191a 0 3deg,#3a3537 3deg 6deg);filter:brightness(${.5+i/90})`}"></div>`}
   h+=`<div style="position:absolute;left:-6px;top:${-R+18}px;width:12px;height:95px;border-radius:6px;background:#ff1f3a;box-shadow:0 0 22px #ff1f3a,0 0 6px #fff;transform:translateZ(136px) rotateZ(0deg);transform-origin:6px ${R-18}px"></div>`;
   h+=`<div style="position:absolute;left:${-R-60}px;top:${-R-60}px;width:${2*R+120}px;height:${2*R+120}px;border-radius:50%;transform:translateZ(1px);background:conic-gradient(from 220deg,#ff1f3a 0 140deg,rgba(255,31,58,.12) 140deg 280deg,transparent 280deg);-webkit-mask:radial-gradient(circle,transparent ${R+28}px,#000 ${R+30}px,#000 ${R+44}px,transparent ${R+46}px);filter:drop-shadow(0 0 12px #ff1f3a)"></div>`;
   h+='</div>';k.innerHTML=h;ov.insertBefore(k,ov.querySelector('#cursor'));
   const cur=document.getElementById('cursor');cur.style.transform='translate(640px,790px) scale(2.6)';cur.style.opacity=1;
   const lab=document.createElement('div');lab.style.cssText='position:absolute;left:0;right:0;top:1320px;text-align:center;color:#fff;font:900 italic 80px Arial;letter-spacing:.06em;text-shadow:0 0 30px #ff1f3a';lab.innerHTML='CUT <span style="color:#ff4a62">260 Hz</span>';ov.insertBefore(lab,cur);
 }},
 {n:5,t:B*9.4,title:'5 · TÚNEL DE ONDA',sub:'En los parones la cámara se mete en el osciloscopio y vuela por la onda',fn:()=>{
   const ov=document.getElementById('ov');const s=document.createElement('div');s.style.cssText='position:absolute;inset:0;perspective:900px;perspective-origin:50% 48%;background:radial-gradient(circle at 50% 48%,#3a0a14,#050204 70%);overflow:hidden';
   const m=window.__mockScope||[];let h='<div style="position:absolute;left:50%;top:48%;transform-style:preserve-3d">';
   for(let i=0;i<26;i++){const z=-i*260,R=620;const pts=[];for(let a=0;a<=128;a++){const th=a/128*Math.PI*2;const v=Math.sin(th*6+i*.9)*.5+Math.sin(th*13+i*.4)*.3+Math.sin(th*3-i)*.2;const rr=R*(1+.12*v);pts.push(((Math.cos(th)*rr)+R*1.3).toFixed(1)+','+((Math.sin(th)*rr)+R*1.3).toFixed(1))}
     const op=Math.max(.08,1-i/26);h+=`<svg width="${R*2.6}" height="${R*2.6}" style="position:absolute;left:${-R*1.3}px;top:${-R*1.3}px;transform:translateZ(${z}px) rotateZ(${i*7}deg);overflow:visible"><polyline points="${pts.join(' ')}" fill="none" stroke="${i%4===0?'#ffd0d6':'#ff1f3a'}" stroke-width="${i%4===0?5:9}" opacity="${op}" style="filter:drop-shadow(0 0 14px #ff1f3a)"/></svg>`}
   for(let i=0;i<60;i++){const a=i*2.4,r=700+((i*97)%300),z=-((i*331)%6000);h+=`<div style="position:absolute;width:8px;height:120px;left:${Math.cos(a)*r}px;top:${Math.sin(a)*r}px;transform:translateZ(${z}px) rotateZ(${a*57.3+90}deg);background:linear-gradient(#ff4a62,transparent);opacity:.7"></div>`}
   h+='</div>';s.innerHTML=h+'<div style="position:absolute;left:0;right:0;top:46%;text-align:center;font:900 italic 46px Arial;color:#fff;letter-spacing:.3em;text-shadow:0 0 24px #ff1f3a;opacity:.9">DRUM FILL</div>';
   ov.insertBefore(s,ov.firstChild);document.getElementById('cursor').style.opacity=0;
 }}];
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));const b=await chromium.launch();
 try{for(const idea of ideas.filter(i=>!process.argv[2]||process.argv[2].split(',').includes(String(i.n)))){const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});await p.addInitScript(()=>localStorage.setItem('kricker.lang','es'));
   await p.goto('http://127.0.0.1:'+PORT+'/');await p.waitForFunction(()=>window.__promoReady===true,{},{timeout:15000});
   await p.evaluate(T=>window.__promoFrame(T),idea.t);let arg='null';
   if(idea.shots){await p.evaluate(()=>{const cam=document.getElementById('cam');cam.style.transform='none';cam.style.filter='none';document.getElementById('ov').style.display='none';document.getElementById('chassis').style.display='none';document.getElementById('sheen').style.display='none'});
    const list=[];for(const sel of idea.shots){const e=await p.$(sel);if(!e)continue;const bb=await e.boundingBox();const buf=await e.screenshot({type:'png'});list.push({x:bb.x,y:bb.y,w:bb.width,h:bb.height,src:'data:image/png;base64,'+buf.toString('base64')})}
    const x0=Math.min(...list.map(l=>l.x)),y0=Math.min(...list.map(l=>l.y)),x1=Math.max(...list.map(l=>l.x+l.w)),y1=Math.max(...list.map(l=>l.y+l.h));const ins={x:x0,y:y0,width:x1-x0,height:y1-y0};console.log('rect',JSON.stringify(ins),list.map(l=>[l.x|0,l.y|0,l.w|0,l.h|0].join(',')).join(' '));await p.evaluate(()=>{document.getElementById('ov').style.display='';document.getElementById('cam').style.opacity=0});arg=JSON.stringify({list,ins:{x:ins.x,y:ins.y,w:ins.width,h:ins.height}})}
   await p.evaluate(`(${idea.fn.toString().replace(/\bW\b/g,'1080').replace(/\bH\b/g,'1920')})(${arg})`);
   // idea label on every mockup
   await p.evaluate(([t,s])=>{for(const id of ['cap','capbg','hdr'])document.getElementById(id).style.opacity=0;const l=document.createElement('div');l.style.cssText='position:absolute;left:60px;right:60px;top:90px;color:#fff;font-family:Arial;z-index:10';
     l.innerHTML=`<div style="font:900 italic 64px Arial;text-shadow:0 0 24px #ff1f3a,0 4px 12px #000">${t}</div><div style="margin-top:14px;font:600 32px Arial;color:#ffd5db;text-shadow:0 2px 8px #000">${s}</div>`;document.getElementById('ov').appendChild(l)},[idea.title,idea.sub]);
   await p.waitForTimeout(150);await p.screenshot({path:path.join(__dirname,`idea-${idea.n}.jpg`),type:'jpeg',quality:90});await p.close();console.log('idea',idea.n)}}
 finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
