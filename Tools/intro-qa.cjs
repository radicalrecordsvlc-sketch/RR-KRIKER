// Intro + motion QA: the opening plays, is skippable, never blocks, respects reduced motion, renders deterministically and
// cheaply, and every animation clock stops by itself. Run: node Tools/intro-qa.cjs
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),web=path.join(root,'Web');let failures=0;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const server=http.createServer((req,res)=>{const file=path.resolve(web,'.'+((req.url||'/')==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(web+path.sep)){res.writeHead(403);return res.end()}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(data)})});
(async()=>{await new Promise(r=>server.listen(9881,'127.0.0.1',r));
 // unlock requestAnimationFrame from the 60 Hz headless vsync so the clock runs as fast as a 120+ Hz screen would allow
 const browser=await chromium.launch({headless:true,args:['--disable-gpu-vsync','--disable-frame-rate-limit']});
 const test=async(name,fn)=>{try{await fn();console.log('PASS '+name)}catch(e){++failures;console.log('FAIL '+name+': '+e.message)}};
 async function open(opts={},mode='force'){const ctx=await browser.newContext({viewport:{width:1180,height:820},deviceScaleFactor:opts.dpr||1,reducedMotion:opts.reduce?'reduce':'no-preference'});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.addInitScript(m=>{window.KRICKER_INTRO_MODE=m},mode);await page.goto('http://127.0.0.1:9881/');return {page,ctx,errors}}
 const wait=(page,fn,ms=4000)=>page.waitForFunction(fn,null,{timeout:ms});

 await test('Intro plays over the panel, hands over to it and removes itself',async()=>{const {page,ctx,errors}=await open();
  await wait(page,()=>KRICKER_INTRO.state()==='playing');assert.equal(await page.locator('#kr-intro').count(),1);
  assert.equal(await page.evaluate(()=>document.getElementById('instrument').style.opacity),'0');
  const t0=Date.now();await wait(page,()=>KRICKER_INTRO.state()==='done');const ms=Date.now()-t0;
  assert.equal(await page.locator('#kr-intro').count(),0);assert.equal(await page.evaluate(()=>document.getElementById('instrument').style.opacity),'');
  const s=await page.evaluate(()=>KRICKER_INTRO.stats()),fps=s.frames/1080*1000;
  console.log('     intro '+ms+' ms wall, '+s.frames+' frames = '+fps.toFixed(0)+' fps, render p50 '+s.p50+' ms p95 '+s.p95+' ms');
  assert.ok(ms<1700,'intro too long: '+ms);assert.ok(fps>=120,'clock below 120 fps: '+fps.toFixed(0));assert.ok(s.p95<8,'p95 over budget');
  await wait(page,()=>!document.querySelector('.kr-rise'),3000);await wait(page,()=>!Motion.running(),3000);assert.deepEqual(errors,[]);await ctx.close()});

 await test('A click skips straight to the hand-over',async()=>{const {page,ctx}=await open();await wait(page,()=>KRICKER_INTRO.state()==='playing');await page.waitForTimeout(150);
  const t0=Date.now();await page.mouse.click(600,400);await wait(page,()=>KRICKER_INTRO.state()==='done');assert.ok(Date.now()-t0<450,'skip took '+(Date.now()-t0)+' ms');await ctx.close()});

 await test('A key skips too and is not sent to the panel',async()=>{const {page,ctx}=await open();await wait(page,()=>KRICKER_INTRO.state()==='playing');
  const t0=Date.now();await page.keyboard.press('Space');await wait(page,()=>KRICKER_INTRO.state()==='done');assert.ok(Date.now()-t0<450);await ctx.close()});

 await test('Reduced motion: no intro, panel visible at once, values snap',async()=>{const {page,ctx,errors}=await open({reduce:true});
  assert.equal(await page.evaluate(()=>KRICKER_INTRO.state()),'done');assert.equal(await page.locator('#kr-intro').count(),0);
  assert.equal(await page.evaluate(()=>getComputedStyle(document.getElementById('instrument')).opacity),'1');
  await page.evaluate(()=>STING_TEST.loadPreset(3));assert.equal(await page.evaluate(()=>Motion.running()),false);assert.deepEqual(errors,[]);await ctx.close()});

 await test('Automated browsers skip the intro unless forced',async()=>{const {page,ctx}=await open({},'auto');assert.equal(await page.evaluate(()=>KRICKER_INTRO.state()),'done');
  assert.equal(await page.locator('#kr-intro').count(),0);await ctx.close()});

 await test('render(t) is deterministic (same t, same image)',async()=>{const {page,ctx,errors}=await open({},'off');
  const r=await page.evaluate(async()=>{const a=(await KRICKER_INTRO.renderAt(520)).toDataURL(),b=(await KRICKER_INTRO.renderAt(910)).toDataURL(),c=(await KRICKER_INTRO.renderAt(520)).toDataURL();return {same:a===c,differs:a!==b}});
  assert.ok(r.same,'same t gave different images');assert.ok(r.differs);await page.evaluate(()=>KRICKER_INTRO.finish());assert.deepEqual(errors,[]);await ctx.close()});

 await test('At DPR 2 the intro stays fluid and inside the 8 ms budget',async()=>{const {page,ctx,errors}=await open({dpr:2});await wait(page,()=>KRICKER_INTRO.state()==='done');
  const s=await page.evaluate(()=>KRICKER_INTRO.stats()),fps=s.frames/1080*1000;console.log('     DPR2 '+s.frames+' frames = '+fps.toFixed(0)+' fps, render p50 '+s.p50+' ms p95 '+s.p95+' ms');
  assert.ok(fps>=90,'fps '+fps.toFixed(0)+' (headless rasterises in software; a GPU WebView has far more headroom)');assert.ok(s.p95<8,'p95 '+s.p95);assert.deepEqual(errors,[]);await ctx.close()});

 await test('Knobs and screens glide to a new preset and the clock then stops',async()=>{const {page,ctx,errors}=await open({},'off');
  const r=await page.evaluate(async()=>{STING_TEST.discrete('cut',300);STING_TEST.discrete('attack',1.5);const mid=Motion.running();await new Promise(r=>setTimeout(r,700));return {mid,after:Motion.running()}});
  assert.ok(r.mid,'no glide started');assert.equal(r.after,false);await page.evaluate(()=>STING_TEST.loadPreset(2));assert.equal(await page.locator('#instrument.kr-sheen').count(),1);
  const knob=page.locator('[data-knob=cut] input.knob-input'),b=await knob.boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2+60,{steps:6});await page.mouse.up();
  await page.waitForTimeout(400);assert.equal(await page.evaluate(()=>Motion.running()),false);assert.deepEqual(errors,[]);await ctx.close()});

 // the plugin answers introOnce=true only the first time per DAW run; a reopened window (new page) gets false
 await test('In the plugin the intro plays on the first window only, a reopened window shows the panel at once',async()=>{
  const ctx=await browser.newContext({viewport:{width:1180,height:820}}),errors=[];
  await ctx.addInitScript(()=>{window.KRICKER_INTRO_MODE='force';const cb=new Map();window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;
   let result=true;if(p.name==='introOnce'){result=!localStorage.getItem('played');localStorage.setItem('played','1')}else if(p.name==='snapshot')result=null;
   setTimeout(()=>cb.get('__juce__complete')?.({promiseId:p.resultId,result}),2)}}}});
  const first=await ctx.newPage();first.on('pageerror',e=>errors.push(e.message));await first.goto('http://127.0.0.1:9881/');
  await wait(first,()=>KRICKER_INTRO.state()==='playing');await wait(first,()=>KRICKER_INTRO.state()==='done');await first.close();
  const again=await ctx.newPage();again.on('pageerror',e=>errors.push(e.message));await again.goto('http://127.0.0.1:9881/');
  await wait(again,()=>KRICKER_INTRO.state()==='done',1000);assert.equal(await again.locator('#kr-intro').count(),0);
  assert.equal(await again.evaluate(()=>getComputedStyle(document.getElementById('instrument')).opacity),'1');assert.deepEqual(errors,[]);await ctx.close()});

 await test('Corner grip resizes the plugin window: scale from the drag, clamped, one request in flight',async()=>{
  const ctx=await browser.newContext({viewport:{width:944,height:656}}),errors=[];
  await ctx.addInitScript(()=>{window.KRICKER_INTRO_MODE='off';window.__sizes=[];let inflight=0;window.__maxInflight=0;const cb=new Map();window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;
   let result=true,delay=2;if(p.name==='resize'){__sizes.push(p.params[0]);inflight++;__maxInflight=Math.max(__maxInflight,inflight);delay=30;result={scale:p.params[0],maximum:1.5}}else if(p.name==='snapshot')result=null;
   setTimeout(()=>{if(p.name==='resize')inflight--;cb.get('__juce__complete')?.({promiseId:p.resultId,result})},delay)}}}});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:9881/');
  const g=await page.locator('#kr-grip').boundingBox();assert.ok(g&&g.x+g.width>=943&&g.y+g.height>=655,'grip not in the corner');
  await page.mouse.move(g.x+9,g.y+9);await page.mouse.down();await page.mouse.move(g.x+9+236,g.y+9+30,{steps:12});await page.waitForTimeout(120);await page.mouse.up();await page.waitForTimeout(80);
  const r=await page.evaluate(()=>({sizes:__sizes,max:__maxInflight}));assert.ok(r.sizes.length>=2,'no live resize');assert.equal(r.max,1,'more than one request in flight');
  assert.ok(Math.abs(r.sizes[r.sizes.length-1]-1)<.01,'final scale '+r.sizes[r.sizes.length-1]);
  await page.mouse.move(g.x+9,g.y+9);await page.mouse.down();await page.mouse.move(g.x+900,g.y+900,{steps:4});await page.waitForTimeout(100);await page.mouse.up();await page.waitForTimeout(80);
  assert.equal(await page.evaluate(()=>__sizes[__sizes.length-1]),1.5,'not clamped to the maximum');assert.deepEqual(errors,[]);await ctx.close()});

 await browser.close();await new Promise(r=>server.close(r));console.log(failures+' intro failures');process.exitCode=failures?1:0;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
