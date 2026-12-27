'use strict';
// RADICAL KRICKER opening (motion-120fps skill): ~1.1 s, skippable with a click or a key, never blocks the plugin.
// The emblem is revealed by a diagonal brush stroke, light traces the card border, rings draw themselves, a waveform
// springs up bar by bar, KRICKER arrives letter by letter, then the card zooms out and fades while the instrument fades in.
// render(t) is pure and deterministic (same t -> same image). Every static layer (background, grain, halo, blurred
// emblem glow, bar heights, glyph positions) is prepared once, so a frame is a handful of drawImage calls.
// Runs on the Motion clock (requestAnimationFrame = the display rate: 120/144/240 Hz on high-refresh screens).
// Off with prefers-reduced-motion, in automated browsers (tests) unless window.KRICKER_INTRO_MODE==='force'.
(function(){
 const M=window.Motion;if(!M)return;
 const OUTRO_START=820,OUTRO_MS=260,TOTAL=OUTRO_START+OUTRO_MS,CW=640,CH=400,RADIUS=22;
 const ACCENT='255,30,56',HOT='255,84,106',WHITE='244,245,248';
 const {seg,clamp01,ease:E}=M;
 const rgba=(c,a)=>'rgba('+c+','+(+a).toFixed(3)+')';
 const FONT='-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Arial,sans-serif';
 function rng(seed){let s=seed>>>0;return()=>{s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0;return s/4294967296}}
 function canvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c}
 // cheap soft blur that works everywhere (WKWebView has no ctx.filter): shrink, then scale back up, twice
 function softBlur(src,factor){let out=src;for(let i=0;i<2;i++){const s=canvas(src.width/factor,src.height/factor);s.getContext('2d').drawImage(out,0,0,s.width,s.height);
  const b=canvas(src.width,src.height),c=b.getContext('2d');c.imageSmoothingQuality='high';c.drawImage(s,0,0,b.width,b.height);out=b}return out}
 function roundRect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}

 class IntroArt {
  constructor(emblem,dpr){this.dpr=Math.max(1,dpr||1);this.emblem=emblem;this.buildStatic();this.buildEmblem();this.buildBars();this.buildText();this.buildSparks()}
  layer(w,h){const c=canvas(w*this.dpr,h*this.dpr),x=c.getContext('2d');x.scale(this.dpr,this.dpr);return [c,x]}
  buildStatic(){
   const [bg,c]=this.layer(CW,CH);c.fillStyle='rgb(8,6,8)';c.fillRect(0,0,CW,CH);roundRect(c,.5,.5,CW-1,CH-1,RADIUS);c.save();c.clip();
   let g=c.createLinearGradient(0,0,0,CH);g.addColorStop(0,'rgb(16,17,23)');g.addColorStop(1,'rgb(7,8,11)');c.fillStyle=g;c.fillRect(0,0,CW,CH);
   g=c.createRadialGradient(CW/2,CH*.42,0,CW/2,CH*.42,CW*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.59)');c.fillStyle=g;c.fillRect(0,0,CW,CH);
   const r=rng(7);for(let i=0,n=CW*CH/90|0;i<n;i++){const a=(4+r()*9)/255;c.fillStyle=r()<.5?'rgba(255,255,255,'+a+')':'rgba(0,0,0,'+(a+6/255)+')';c.fillRect(r()*CW,r()*CH,1,1)}
   c.strokeStyle='rgba(255,255,255,.02)';c.lineWidth=1;c.beginPath();for(let k=1;k<8;k++){const y=CH*k/8;c.moveTo(0,y);c.lineTo(CW,y)}c.stroke();c.restore();this.bg=bg;
   const [halo,h]=this.layer(CW,CH);g=h.createRadialGradient(CW/2,134,0,CW/2,134,250);g.addColorStop(0,rgba(ACCENT,.47));g.addColorStop(.35,rgba(ACCENT,.18));g.addColorStop(1,rgba(ACCENT,0));
   h.save();roundRect(h,.5,.5,CW-1,CH-1,RADIUS);h.clip();h.fillStyle=g;h.fillRect(0,0,CW,CH);h.restore();this.halo=halo;
   const [settled,s]=this.layer(CW,CH);s.setTransform(1,0,0,1,0,0);s.drawImage(bg,0,0);s.globalAlpha=.55;s.drawImage(halo,0,0);this.settled=settled;
   // border points, precomputed once (two strokes leave the top centre and meet at the bottom)
   const pts=[],n=720,per=2*(CW-2*RADIUS)+2*(CH-2*RADIUS)+2*Math.PI*RADIUS;
   const at=d=>{d=((d%per)+per)%per;const top=CW-2*RADIUS,side=CH-2*RADIUS,q=Math.PI*RADIUS/2;
    if(d<top/2)return [CW/2+d,.5];d-=top/2;
    if(d<q){const a=-Math.PI/2+d/RADIUS;return [CW-RADIUS+RADIUS*Math.cos(a),RADIUS+RADIUS*Math.sin(a)]}d-=q;
    if(d<side)return [CW-.5,RADIUS+d];d-=side;
    if(d<q){const a=d/RADIUS;return [CW-RADIUS+RADIUS*Math.cos(a),CH-RADIUS+RADIUS*Math.sin(a)]}d-=q;
    if(d<top)return [CW-RADIUS-d,CH-.5];d-=top;
    if(d<q){const a=Math.PI/2+d/RADIUS;return [RADIUS+RADIUS*Math.cos(a),CH-RADIUS+RADIUS*Math.sin(a)]}d-=q;
    if(d<side)return [.5,CH-RADIUS-d];d-=side;
    if(d<q){const a=Math.PI+d/RADIUS;return [RADIUS+RADIUS*Math.cos(a),RADIUS+RADIUS*Math.sin(a)]}d-=q;
    return [RADIUS+d,.5]};
   for(let i=0;i<n;i++)pts.push(at(per*i/n));this.border=pts;
   const [tip,t]=this.layer(32,32);g=t.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,210,216,.9)');g.addColorStop(.25,'rgba(255,60,84,.59)');g.addColorStop(1,rgba(ACCENT,0));t.fillStyle=g;t.fillRect(0,0,32,32);this.tip=tip}
  buildEmblem(){const e=this.emblem;this.eh=132;this.ew=e?132*e.naturalWidth/Math.max(1,e.naturalHeight):160;if(!e)return;
   // kept at 1.2x so it can arrive from "closer" without losing sharpness
   const big=canvas(this.ew*this.dpr*1.2,this.eh*this.dpr*1.2);big.getContext('2d').drawImage(e,0,0,big.width,big.height);this.big=big;
   const pad=40,[gl,c]=this.layer(this.ew+pad*2,this.eh+pad*2);c.drawImage(big,pad,pad,this.ew,this.eh);c.globalCompositeOperation='source-in';c.fillStyle=rgba(ACCENT,1);c.fillRect(0,0,this.ew+pad*2,this.eh+pad*2);
   this.glow=softBlur(gl,12);this.pad=pad;this.work=canvas(big.width,big.height)}
  buildBars(){const n=33,r=rng(42),hs=[];for(let i=0;i<n;i++){const x=(i-(n-1)/2)/((n-1)/2),env=Math.exp(-2.2*x*x),beat=.62+.38*Math.abs(Math.sin(i*1.7+.4));hs.push(3+23*env*beat*(.75+.25*r()))}this.bars=hs}
  buildText(){const c=canvas(4,4).getContext('2d');this.titleFont='italic 800 44px '+FONT;c.font=this.titleFont;const T='KRICKER',sp=5;let w=0;const xs=[];
   for(const ch of T){xs.push(w);w+=c.measureText(ch).width+sp}w-=sp;this.titleW=w;
   // each letter is a sprite with its red glow baked in: no shadowBlur per frame
   this.title=[...T].map((ch,i)=>{const cw=c.measureText(ch).width,[g,x]=this.layer(cw+40,76);x.font=this.titleFont;x.textBaseline='alphabetic';x.fillStyle=rgba(WHITE,1);x.shadowColor=rgba(ACCENT,.55);x.shadowBlur=18*this.dpr;x.fillText(ch,20,56);return [g,(CW-w)/2+xs[i],cw+40]});
   this.subFont='700 10.5px '+FONT;this.pillFont='700 10.5px '+FONT;c.font=this.pillFont;this.pillW=c.measureText('N E W S T Y L E').width+26;
   const [tc,tx]=this.layer(w+80,76);this.titleLayer=tc;this.titleCtx=tx}
  buildSparks(){const r=rng(9);this.sparks=[];for(let i=0;i<16;i++)this.sparks.push([-150+300*r(),r(),26+44*r(),.9+1.3*r(),380+380*r()])}
  // one frame at t (ms) in card coordinates (0,0,CW,CH)
  paint(c,t){
   const halo=.55*E.outCubic(seg(t,60,420))+.45*Math.exp(-(((t-470)/170)**2))*(t>0?1:0);
   if(t>=420&&Math.abs(halo-.55)<.004)c.drawImage(this.settled,0,0,CW,CH);else{c.drawImage(this.bg,0,0,CW,CH);if(halo>.01){c.globalAlpha=Math.min(1,halo);c.drawImage(this.halo,0,0,CW,CH);c.globalAlpha=1}}
   this.rings(c,t);this.emblemAt(c,t);this.barsAt(c,t);this.sparksAt(c,t);this.titleAt(c,t);this.sub(c,t);this.pill(c,t);this.borderAt(c,t)}
  borderAt(c,t){const k=E.inOutCubic(seg(t,40,560));if(k<=0)return;
   if(k>=1){c.strokeStyle=rgba(ACCENT,(150-75*seg(t,560,820))/255);c.lineWidth=1.4;roundRect(c,.5,.5,CW-1,CH-1,RADIUS);c.stroke();return}
   const pts=this.border,n=pts.length,top=0,reach=Math.floor(k*n/2);c.lineWidth=1.6;c.lineCap='round';c.lineJoin='round';c.strokeStyle=rgba(ACCENT,.78);
   for(const dir of [1,-1]){c.beginPath();let last=null;for(let i=0;i<=reach;i+=2){const p=pts[((top+dir*i)%n+n)%n];if(last)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);last=p}c.stroke();
    if(last)c.drawImage(this.tip,last[0]-16,last[1]-16,32,32)}}
  rings(c,t){const cx=CW/2,cy=128;[88,100].forEach((r,i)=>{const a0=160+i*90,k=E.outQuint(seg(t,a0,a0+640));if(k<=0)return;const fade=1-.45*seg(t,700,1000),rot=(t*(i?-.04:.055))%360,span=(i?220:300)*k;
    c.strokeStyle=i?rgba(WHITE,38/255*fade):rgba(ACCENT,95/255*fade);c.lineWidth=i?1:1.3;c.lineCap='round';const a=-(90+rot)*Math.PI/180;c.beginPath();c.arc(cx,cy,r,a,a-span*Math.PI/180,true);c.stroke();
    if(!i&&k<1){const b=a-span*Math.PI/180;c.drawImage(this.tip,cx+r*Math.cos(b)-9,cy+r*Math.sin(b)-9,18,18)}})}
  emblemAt(c,t){const cx=CW/2,cy=128,reveal=E.outCubic(seg(t,110,560));if(reveal<=0)return;const sc=1.18-.18*E.outExpo(seg(t,90,760)),ew=this.ew*sc,eh=this.eh*sc;
   if(this.glow){const g=.9*Math.exp(-(((t-480)/190)**2))+.42*E.outCubic(seg(t,300,700));if(g>.01){const pad=this.pad*sc;c.globalAlpha=Math.min(1,g)*reveal;c.drawImage(this.glow,cx-ew/2-pad,cy-eh/2-pad,ew+2*pad,eh+2*pad);c.globalAlpha=1}}
   if(!this.big)return;const sweep=seg(t,640,960);
   if(reveal>=1&&!(sweep>0&&sweep<1)){c.drawImage(this.big,cx-ew/2,cy-eh/2,ew,eh);return}
   const w=this.work,q=w.getContext('2d'),iw=w.width,ih=w.height;q.globalCompositeOperation='copy';q.drawImage(this.big,0,0);
   if(reveal<1){q.globalCompositeOperation='destination-in';const diag=iw+ih,pos=-.25*diag+reveal*1.5*diag,a=clamp01((pos-.18*diag)/diag),b=clamp01(pos/diag),g=q.createLinearGradient(0,ih,iw,0);
    g.addColorStop(0,'#000');g.addColorStop(Math.max(0,Math.min(a,.999)),'#000');g.addColorStop(Math.max(.001,Math.min(b,1)),'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(0,0,iw,ih)}
   if(sweep>0&&sweep<1){q.globalCompositeOperation='source-atop';const x=-.4*iw+E.inOutCubic(sweep)*1.8*iw,g=q.createLinearGradient(x-.22*iw,0,x+.22*iw,ih*.35);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,.92)');g.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=g;q.fillRect(0,0,iw,ih);
    q.fillStyle='rgba(255,70,92,'+(70/255*Math.sin(Math.PI*sweep)).toFixed(3)+')';q.fillRect(0,0,iw,ih)}
   q.globalCompositeOperation='source-over';c.drawImage(w,cx-ew/2,cy-eh/2,ew,eh)}
  barsAt(c,t){const n=this.bars.length,step=8,x0=CW/2-(n*step-4)/2,cy=246,mid=(n-1)/2;
   for(let i=0;i<n;i++){const start=300+Math.abs(i-mid)*13,k=E.spring(seg(t,start,start+520));if(k<=0)continue;const live=1+.16*Math.sin(t/95+i*.62)*seg(t,start+300,start+600),hh=Math.max(1.2,this.bars[i]*k*live),dist=Math.abs(i-mid)/mid;
    c.fillStyle=rgba(dist<.18?HOT:ACCENT,(1-.55*dist)*clamp01(k*2));roundRect(c,x0+i*step,cy-hh,4,hh*2,2);c.fill()}
   const k=E.outCubic(seg(t,230,620));if(k>0){const half=(n*step)/2*k+30*k,g=c.createLinearGradient(CW/2-half,0,CW/2+half,0);g.addColorStop(0,rgba(ACCENT,0));g.addColorStop(.5,rgba(ACCENT,.47));g.addColorStop(1,rgba(ACCENT,0));
    c.strokeStyle=g;c.lineWidth=1;c.beginPath();c.moveTo(CW/2-half,cy);c.lineTo(CW/2+half,cy);c.stroke()}}
  sparksAt(c,t){for(const [dx,ph,rise,r,t0] of this.sparks){const life=seg(t,t0,t0+650);if(life<=0||life>=1)continue;const a=Math.sin(Math.PI*life);
   c.fillStyle='rgba(255,90,110,'+(170/255*a).toFixed(3)+')';c.beginPath();c.arc(CW/2+dx+8*Math.sin(life*6+ph*6),238-rise*E.outCubic(life),r,0,Math.PI*2);c.fill()}}
  titleAt(c,t){const Y=318,sweep=seg(t,700,1000),glint=sweep>0&&sweep<1,X0=this.title[0][1]-20;let d=c,ox=0,oy=0;
   if(glint){d=this.titleCtx;d.setTransform(this.dpr,0,0,this.dpr,0,0);d.clearRect(0,0,this.titleW+80,76);ox=X0;oy=Y-56}
   this.title.forEach(([g,x,gw],i)=>{const a0=400+i*26,k=E.outCubic(seg(t,a0,a0+420));if(k<=0)return;const sy=1-.06*(1-k);
    d.globalAlpha=k;d.drawImage(g,x-20-ox,Y-56+18*(1-k)+56*(1-sy)-oy,gw,76*sy)});d.globalAlpha=1;
   if(!glint)return;const x=-40+E.inOutCubic(sweep)*(this.titleW+120),g=d.createLinearGradient(x-40,0,x+40,0);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,120,138,.8)');g.addColorStop(1,'rgba(255,255,255,0)');
   d.globalCompositeOperation='source-atop';d.fillStyle=g;d.fillRect(x-40,0,80,76);d.globalCompositeOperation='source-over';c.drawImage(this.titleLayer,ox,oy,this.titleW+80,76)}
  sub(c,t){const k=E.outCubic(seg(t,560,900));if(k<=0)return;const S='RADICAL RECORDS',Y=352,sp=4+10*(1-k);c.font=this.subFont;let w=0;const ws=[...S].map(ch=>{const m=c.measureText(ch).width;w+=m+sp;return m});w-=sp;
   let x=(CW-w)/2;c.fillStyle=rgba(ACCENT,230/255*k);c.shadowBlur=0;[...S].forEach((ch,i)=>{c.fillText(ch,x,Y);x+=ws[i]+sp});
   const line=26*E.outCubic(seg(t,620,900));if(line>.5){c.strokeStyle=rgba(ACCENT,140/255*k);c.lineWidth=1;c.beginPath();const yl=Y-4,l=(CW-w)/2-12,r=(CW+w)/2+12;c.moveTo(l-line,yl);c.lineTo(l,yl);c.moveTo(r,yl);c.lineTo(r+line,yl);c.stroke()}}
  pill(c,t){const k=seg(t,620,900);if(k<=0)return;const pw=this.pillW,ph=24,x=CW-22-pw,y=22,s=Math.max(0,E.outBack(k));c.save();c.translate(x+pw/2,y+ph/2);c.scale(s,s);c.globalAlpha=clamp01(k*1.6);
   const g=c.createLinearGradient(-pw/2,0,pw/2,0);g.addColorStop(0,'rgb(153,0,20)');g.addColorStop(1,'rgb(255,30,56)');c.fillStyle=g;roundRect(c,-pw/2,-ph/2,pw,ph,ph/2);c.fill();c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=1;c.stroke();
   c.font=this.pillFont;c.fillStyle='rgb(255,241,242)';c.textAlign='center';c.textBaseline='middle';c.fillText('N E W S T Y L E',0,.5);c.restore()}
 }

 // ---- the overlay -------------------------------------------------------------------------------------------------------
 const instrument=document.getElementById('instrument');
 let art=null,cv=null,box=null,ctx=null,state='idle',t0=0,skipAt=-1,frames=0,cost=[],guard=0,entered=false;
 const automated=()=>navigator.webdriver&&window.KRICKER_INTRO_MODE!=='force';
 function shouldPlay(){return window.KRICKER_INTRO_MODE!=='off'&&!M.reduced()&&!automated()}
 // outro: the card zooms 1 -> 1.035 and fades (in cubic) while the instrument fades in (out cubic); a skip shortens it
 function outro(t){const start=skipAt>=0?Math.min(skipAt,OUTRO_START):OUTRO_START,len=skipAt>=0&&skipAt<OUTRO_START?180:OUTRO_MS;return [seg(t,start,start+len),start+len]}
 // Only the card is a canvas (CW x CH at k, device pixels); the black backdrop is a plain element and the outro zoom and
 // fades are CSS transform/opacity, so the compositor does them and each frame rasterises the card alone.
 const scaleK=()=>Math.max(.5,Math.min(innerWidth/700,innerHeight/470,1.3));
 function size(){const k=scaleK(),dpr=Math.min(2,devicePixelRatio||1),w=Math.round(CW*k),h=Math.round(CH*k),pw=Math.round(w*dpr),ph=Math.round(h*dpr);
  if(cv.width!==pw||cv.height!==ph){cv.width=pw;cv.height=ph;cv.style.width=w+'px';cv.style.height=h+'px';cv.style.margin=(-h/2)+'px 0 0 '+(-w/2)+'px'}return {sx:pw/CW,sy:ph/CH}}
 function frameAt(t){const s=size(),[o]=outro(t);ctx.setTransform(s.sx,0,0,s.sy,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';art.paint(ctx,t);
  if(o>0&&!entered)enter();const out=E.inCubic(o),z=(1+.035*out).toFixed(4);cv.style.transform='scale('+z+')';box.style.opacity=String(1-out);instrument.style.opacity=String(E.outCubic(o))}
 // the panels rise into place one after another while the card fades (window.KRICKER_ENTER is also used without the intro)
 function enter(){entered=true;if(window.KRICKER_ENTER)window.KRICKER_ENTER()}
 function finish(){if(state==='done')return;state='done';clearTimeout(guard);M.remove(loop);if(box){box.remove();box=null;cv=null}instrument.style.opacity='';removeEventListener('keydown',skip,true);
  window.KRICKER_INTRO.frames=frames;if(!entered&&art)enter()}
 function loop(now){if(state!=='playing')return false;const t=now-t0,a=performance.now();try{frameAt(t)}catch(e){finish();return false}cost.push(performance.now()-a);++frames;
  if(t>=outro(t)[1]){finish();return false}return true}
 function skip(e){if(state!=='playing')return;if(e&&e.type==='keydown'){e.preventDefault();e.stopPropagation()}if(skipAt<0)skipAt=performance.now()-t0}
 async function prepare(){if(art)return art;let img=new Image();img.src='logo_emblem.png';try{await img.decode()}catch(e){img=null}
  art=new IntroArt(img,Math.min(2,devicePixelRatio||1)*scaleK());return art}
 function mount(){box=document.createElement('div');box.id='kr-intro';box.setAttribute('aria-hidden','true');
  box.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgb(8,6,8);will-change:opacity;cursor:pointer;touch-action:none;contain:strict';
  cv=document.createElement('canvas');cv.style.cssText='position:absolute;left:50%;top:50%;will-change:transform';box.appendChild(cv);document.body.appendChild(box);ctx=cv.getContext('2d',{alpha:false});
  box.addEventListener('pointerdown',e=>{e.preventDefault();skip(e)});addEventListener('keydown',skip,true)}
 async function play(){if(state!=='idle')return;if(!shouldPlay()){state='done';instrument.style.opacity='';return}state='loading';instrument.style.opacity='0';
  guard=setTimeout(finish,4000);   // whatever happens, the instrument is visible after 4 s
  try{
   // in the plugin the opening plays once per DAW / standalone run: reopening the window or a second instance shows the panel at once
   if(typeof hosted!=='undefined'&&hosted&&!(await native('introOnce').catch(()=>false))){finish();return}
   await prepare();if(state!=='loading')return;mount();state='playing';t0=performance.now();frameAt(0);M.add(loop)}catch(e){finish()}}
 // deterministic frame for tests and the sample video: no clock, the caller sets t
 async function renderAt(t){await prepare();if(state==='idle'||state==='done'){state='render';skipAt=-1}if(!cv)mount();frameAt(t);return cv}
 function stats(){const s=[...cost].sort((a,b)=>a-b),q=p=>s.length?+s[Math.min(s.length-1,Math.floor(s.length*p))].toFixed(2):0;return {frames,p50:q(.5),p95:q(.95),max:s.length?+s[s.length-1].toFixed(2):0}}
 window.KRICKER_INTRO={play,skip,finish,renderAt,stats,duration:TOTAL,state:()=>state,frames:0};
 // hide the instrument right away (no flash of the panel), then start once every script has run
 if(shouldPlay())instrument.style.opacity='0';
 function start(){const host=typeof hosted!=='undefined'&&hosted;
  if(!host){play();return}
  // a hidden, retained editor waits for its first show; hiding it mid-intro ends the intro
  const prev=window.STING_VISIBILITY;window.STING_VISIBILITY=v=>{if(prev)prev(v);if(v&&state==='idle')play();else if(!v&&(state==='playing'||state==='loading'))finish()};
  if(!document.hidden&&(typeof uiVisible==='undefined'||uiVisible))play()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else setTimeout(start,0);
})();
