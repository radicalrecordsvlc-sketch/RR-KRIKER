'use strict';
// RADICAL KRICKER motion engine (motion-120fps skill, web version).
// One requestAnimationFrame clock for every animation of the plugin: it runs at the display rate (120/144/240 Hz on
// high-refresh screens), everything is driven by time (performance.now), never by frame count, so the speed is the same
// at any refresh rate, and the clock stops by itself when nothing is animating (zero CPU at rest).
// A subscriber is fn(now) -> keep (anything but false keeps it). A subscriber that throws is removed, never the clock.
(function(){
 const subs=new Set();let raf=0,frames=0;
 const reduce=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):{matches:false};
 function tick(now){raf=0;++frames;
  for(const fn of [...subs]){let keep=false;try{keep=fn(now)!==false}catch(e){keep=false}if(!keep)subs.delete(fn)}
  if(subs.size)raf=requestAnimationFrame(tick)}
 function add(fn){subs.add(fn);if(!raf)raf=requestAnimationFrame(tick);return fn}
 function remove(fn){subs.delete(fn)}
 const clamp01=x=>x<=0?0:x>=1?1:x;
 const ease={linear:x=>x,outCubic:x=>1-(1-x)**3,outQuint:x=>1-(1-x)**5,outExpo:x=>x>=1?1:1-2**(-10*x),inCubic:x=>x**3,
  inOutCubic:x=>x<.5?4*x**3:1-(-2*x+2)**3/2,outBack:(x,s=1.9)=>{x-=1;return 1+(s+1)*x**3+s*x**2},
  spring:(x,k=7.5,d=5.2)=>x<=0?0:x>=1?1:1-Math.exp(-d*x)*Math.cos(k*x)};
 // progress 0..1 of the span [a,b] (ms)
 const seg=(t,a,b)=>b>a?clamp01((t-a)/(b-a)):(t>=b?1:0);
 // tween(ms, ease, update(k), done): time based, update gets the eased progress
 function tween(ms,e,update,done){const t0=performance.now();return add(now=>{const k=clamp01((now-t0)/ms);update(e(k));if(k>=1){if(done)done();return false}})}
 window.Motion={add,remove,ease,seg,clamp01,tween,reduced:()=>!!reduce.matches,frames:()=>frames,running:()=>raf!==0};
})();
