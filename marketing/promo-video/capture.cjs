// Renders the promo frame by frame from the real plugin interface (Web/), driven by a virtual clock:
// a mocked JUCE backend returns the parameter values, meters and scope of the rendered soundtrack at time T,
// and an overlay draws the cursor, camera moves, captions, intro and end card. Usage: node capture.cjs [fromFrame] [toFrame]
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const c=require('./choreo.cjs'),root=path.resolve(__dirname,'..','..'),build=path.join(__dirname,'build'),frames=process.env.FRAMES_DIR||path.join(build,'frames');
// PROMO_FPS / PROMO_SCALE (env): render at another frame rate or resolution (2 = 2160x3840) from the same virtual clock.
const FPS=+(process.env.PROMO_FPS||c.FPS),SCALE=+(process.env.PROMO_SCALE||1),W=1080,H=1920,total=Math.round(c.DURATION*FPS);
const from=+(process.argv[2]||0),to=+(process.argv[3]||total),PORT=9890+Math.floor(from/10)%500;
fs.mkdirSync(frames,{recursive:true});
// METERS (env): meters.json rendered at the same rate (METER_FPS=PROMO_FPS ./render-audio <dir>); its rate is the overlay's sample rate.
const meterFile=process.env.METERS||path.join(build,'meters.json'),meterFps=+(process.env.METERS_FPS||c.FPS);
const data={fps:meterFps,duration:c.DURATION,bar:c.BAR,beat:c.B,presets:c.presets,presetAt:c.presetAt,ramps:c.ramps,notes:c.notes,cursor:c.cursor,captions:c.captions,camera:c.camera,
 specs:c.specs,drums:c.drums.filter(d=>d.type==='kicksample').map(d=>d.t),tunnels:c.tunnels,macros:c.macros,meters:JSON.parse(fs.readFileSync(meterFile,'utf8'))};
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=(req.url||'/').split('?')[0];
 if(u==='/__promo.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(data))}
 if(u==='/__overlay.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(path.join(__dirname,'overlay.js')))}
 const f=path.resolve(root,'Web','.'+(u==='/'?'/index.html':u));if(!f.startsWith(path.join(root,'Web'))){res.writeHead(403);return res.end()}
 fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');
  if(u==='/'||u==='/index.html'){d=String(d).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'').replace('<script src="schema.js">','<script src="/__overlay.js"></script><script src="schema.js">')}res.end(d)})});
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));const b=await chromium.launch();
 try{const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:SCALE});const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.addInitScript(()=>localStorage.setItem('kricker.lang','es'));
  await p.goto('http://127.0.0.1:'+PORT+'/');await p.waitForFunction(()=>window.__promoReady===true,{},{timeout:15000});
  // snapshots of each module panel for the exploded-view intro (taken once, before any frame)
  { await p.evaluate(()=>{for(const id of ['ov','chassis','sheen'])document.getElementById(id).style.visibility='hidden';const cam=document.getElementById('cam');cam.style.transform='none';cam.style.filter='none';document.getElementById('instrument').style.webkitBoxReflect='none'});
    const list=[];for(const sel of ['.toolbar','.panel.filter','.panel.oscillators','#lfo1','#lfo2','#amp','#filter-env','.distortion','#keyboard']){const e=await p.$(sel);if(!e)continue;const bb=await e.boundingBox();if(!bb)continue;
     list.push({x:bb.x,y:bb.y,w:bb.width,h:bb.height,src:'data:image/png;base64,'+(await e.screenshot({type:'png'})).toString('base64')})}
    await p.evaluate(l=>{window.__shots=l;for(const id of ['ov','chassis','sheen'])document.getElementById(id).style.visibility='';document.getElementById('instrument').style.webkitBoxReflect=''},list) }
  const t0=Date.now();
  for(let f=from;f<to;f++){await p.evaluate(T=>window.__promoFrame(T),f/FPS);await p.screenshot({path:path.join(frames,String(f).padStart(5,'0')+'.jpg'),type:'jpeg',quality:93,timeout:+(process.env.PROMO_SHOT_TIMEOUT||30000)});
   if(f%150===0)console.log('frame',f,'/',total,((Date.now()-t0)/1000).toFixed(0)+'s')}
  if(errs.length)console.log('page errors:',errs.slice(0,5));
 }finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
