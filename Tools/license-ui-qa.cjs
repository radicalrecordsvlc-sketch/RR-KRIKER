// Browser-level check of the licence panel with a mocked JUCE backend. Usage: node Tools/license-ui-qa.cjs [chromium|msedge-path]
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{const file=path.resolve(root,'Web','.'+((req.url||'/')==='/'?'/index.html':req.url));if(!file.startsWith(path.join(root,'Web')+path.sep)){res.writeHead(403);return res.end()}fs.readFile(file,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css'})[path.extname(file)]||'application/octet-stream');res.end(d)})});
(async()=>{await new Promise(r=>server.listen(9879,'127.0.0.1',r));
 const browser=await chromium.launch(process.argv[2]?{executablePath:process.argv[2],headless:true}:{headless:true});
 try{const page=await browser.newPage({viewport:{width:1180,height:820}}),errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{localStorage.setItem('kricker.lang','es');const cb=new Map();window.__LIC={calls:[],info:{enabled:true,state:'demo',blocked:false,busy:false,edition:'',message:'',expiresAt:0,demoDaysLeft:5,canBuy:true}};
   window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;window.__LIC.calls.push(p.name);let r=true;
    if(p.name==='snapshot')r={tempo:140,voices:0,patch:0,peak:0,peakL:0,peakR:0,midiActivity:0,scope:[]};
    if(p.name==='licenseStartDemo'){window.__LIC.demoStarted=true;Object.assign(window.__LIC.info,{state:'demo',blocked:false,demoDaysLeft:7})}
    if(p.name==='licenseActivate'){window.__LIC.key=p.params[0];Object.assign(window.__LIC.info,{state:'licensed',message:'Licencia activada. ¡Gracias!',edition:'kricker'})}
    if(p.name.startsWith('license'))r=window.__LIC.info;
    setTimeout(()=>cb.get('__juce__complete')?.({promiseId:p.resultId,result:r}),0)}}}});
  await page.goto('http://127.0.0.1:9879');
  await page.waitForFunction(()=>document.querySelector('#lic-btn')&&!document.querySelector('#lic-btn').hidden,{},{timeout:5000});
  await page.evaluate(()=>{Object.assign(window.__LIC.info,{state:'welcome',blocked:true,demoDaysLeft:0});window.STING_LICENSE.render(window.__LIC.info)});
  await page.waitForFunction(()=>document.querySelector('#lic-overlay.open'),{},{timeout:5000});
  for(const id of['#lic-demo','#lic-activate','#lic-buy'])assert.ok(await page.isVisible(id),id);assert.ok(await page.isHidden('#lic-close'));
  assert.match(await page.textContent('#lic-demo'),/DEMO 7/);console.log('PASS Welcome shows DEMO / ACTIVAR / COMPRAR on first open, no close button');
  await page.click('#lic-demo');await page.waitForFunction(()=>window.__LIC.demoStarted&&!document.querySelector('#lic-overlay.open'),{},{timeout:4000});console.log('PASS Starting the demo calls the plugin and closes the panel');

  assert.match(await page.textContent('#lic-btn'),/DEMO · 7 d/);console.log('PASS Demo button shows remaining days');
  await page.evaluate(()=>{Object.assign(window.__LIC.info,{state:'demo',blocked:false,demoDaysLeft:7,demoHoursLeft:155});window.STING_LICENSE.render(window.__LIC.info)});assert.match(await page.textContent('#lic-btn'),/DEMO · 6D 11H/);
  await page.evaluate(()=>{Object.assign(window.__LIC.info,{demoDaysLeft:1,demoHoursLeft:11});window.STING_LICENSE.render(window.__LIC.info)});assert.match(await page.textContent('#lic-btn'),/DEMO · 11H$/);console.log('PASS Demo counter shows days and hours');
  await page.click('#lic-btn');assert.ok(await page.isVisible('#lic-overlay'));console.log('PASS Licence panel opens');
  await page.fill('#lic-key','abcde-12345-fghij');await page.keyboard.press('Enter');
  await page.waitForFunction(()=>/Licencia activa/.test(document.querySelector('#lic-state').textContent),{},{timeout:4000});
  assert.equal(await page.evaluate(()=>window.__LIC.key),'abcde-12345-fghij');console.log('PASS Activation sends the key natively and shows the licensed state');
  assert.ok(await page.isHidden('#lic-key'));console.log('PASS Key field is hidden once licensed');
  await page.evaluate(()=>{Object.assign(window.__LIC.info,{state:'demo_expired',blocked:true,message:'',demoDaysLeft:0});window.STING_LICENSE.render(window.__LIC.info)});
  assert.match(await page.textContent('#lic-state'),/silenciado/);assert.match(await page.textContent('#lic-btn'),/ACTIVAR LICENCIA/);console.log('PASS Blocked state is explained');
  await page.evaluate(()=>window.STING_LICENSE.render({enabled:false}));assert.ok(await page.isHidden('#lic-btn'));console.log('PASS Disabled build hides the panel');
  assert.deepEqual(errors,[]);console.log('PASS No JavaScript errors');
 }finally{await browser.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
