// Hosted-page QA with a mocked plugin backend: keys light with the notes the engine reports, and the mandatory update gate.
// Run: node Tools/hosted-qa.cjs
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),web=path.join(root,'Web');let failures=0;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png'};
const server=http.createServer((req,res)=>{const file=path.resolve(web,'.'+((req.url||'/')==='/'?'/index.html':req.url.split('?')[0]));if(!file.startsWith(web+path.sep)){res.writeHead(403);return res.end()}
 fs.readFile(file,(e,data)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(data)})});
(async()=>{await new Promise(r=>server.listen(9889,'127.0.0.1',r));const browser=await chromium.launch({headless:true});
 const test=async(name,fn)=>{try{await fn();console.log('PASS '+name)}catch(e){++failures;console.log('FAIL '+name+': '+e.message)}};
 async function open(){const ctx=await browser.newContext({viewport:{width:1180,height:820}}),errors=[];
  await ctx.addInitScript(()=>{const cb=new Map();window.MOCK={notes:[],update:{enabled:true,state:'idle',latest:'',mandatory:false,canSkip:false},calls:[]};
   window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;MOCK.calls.push(p.name);let result=true;
    if(p.name==='snapshot')result={cut:20000,tempo:140,voices:MOCK.notes.length,patch:0,peak:0,peakL:0,peakR:0,midiActivity:0,scope:[],notes:MOCK.notes};
    else if(p.name==='updateInfo')result=MOCK.update;
    else if(p.name==='updateInstall'){MOCK.update={...MOCK.update,state:'downloading'};result=MOCK.update}
    else if(p.name==='updateSkip'){MOCK.update={...MOCK.update,mandatory:false,canSkip:false};result=MOCK.update}
    else if(p.name==='licenseInfo')result=null;
    setTimeout(()=>cb.get('__juce__complete')?.({promiseId:p.resultId,result}),2)}}}});
  const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:9889/');return {page,ctx,errors}}

 await test('Keys light with the notes the engine plays (piano roll / controller), dim outside C3-B4, and go dark on note off',async()=>{const {page,ctx,errors}=await open();
  await page.evaluate(()=>{MOCK.notes=[60,64,86,30]});await page.waitForFunction(()=>document.querySelectorAll('.key.midi').length===2,null,{timeout:2000});
  const lit=await page.evaluate(()=>({midi:[...document.querySelectorAll('.key.midi')].map(k=>+k.dataset.note),ghost:[...document.querySelectorAll('.key.ghost')].map(k=>+k.dataset.note).sort()}));
  assert.deepEqual(lit.midi,[60,64]);assert.deepEqual(lit.ghost,[54,62]);
  await page.evaluate(()=>{MOCK.notes=[]});await page.waitForFunction(()=>!document.querySelector('.key.midi,.key.ghost'),null,{timeout:2000});assert.deepEqual(errors,[]);await ctx.close()});

 await test('Mandatory update covers the plugin, installs from its button, and only a failed install offers to carry on',async()=>{const {page,ctx,errors}=await open();
  assert.equal(await page.locator('#upd-gate.open').count(),0);
  await page.evaluate(()=>{MOCK.update={enabled:true,state:'available',latest:'0.9.0',mandatory:true,canSkip:false};KRICKER_UPDATE.render(MOCK.update)});
  await page.waitForSelector('#upd-gate.open');assert.ok((await page.locator('#upd-text').textContent()).includes('0.9.0'));assert.ok(!await page.locator('#upd-skip').isVisible());
  // the panel behind cannot be used
  const hit=await page.evaluate(()=>{const r=document.querySelector('[data-knob=cut]').getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2).closest('#upd-gate')!==null});assert.ok(hit,'panel still clickable');
  await page.locator('#upd-go').click();await page.waitForFunction(()=>document.getElementById('upd-go').disabled);assert.ok(await page.evaluate(()=>MOCK.calls.includes('updateInstall')));
  await page.evaluate(()=>{MOCK.update={enabled:true,state:'error',latest:'0.9.0',message:'No se pudo instalar',mandatory:true,canSkip:true};KRICKER_UPDATE.render(MOCK.update)});
  assert.ok(await page.locator('#upd-skip').isVisible());assert.ok(['REINTENTAR ACTUALIZACIÓN','RETRY UPDATE'].includes(await page.locator('#upd-go').textContent()));
  await page.locator('#upd-skip').click();await page.waitForFunction(()=>!document.querySelector('#upd-gate.open'));assert.deepEqual(errors,[]);await ctx.close()});

 await browser.close();await new Promise(r=>server.close(r));console.log(failures+' hosted failures');process.exitCode=failures?1:0;
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
