// Renders the promo frame by frame from the real plugin interface (Web/), driven by a virtual clock:
// a mocked JUCE backend returns the parameter values, meters and scope of the rendered soundtrack at time T,
// and an overlay draws the cursor, camera moves, captions, intro and end card. Usage: node capture.cjs [fromFrame] [toFrame]
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const c=require('./choreo.cjs'),root=path.resolve(__dirname,'..','..'),build=path.join(__dirname,'build'),frames=process.env.FRAMES_DIR||path.join(build,'frames');
const W=1080,H=1920,total=Math.round(c.DURATION*c.FPS);
const from=+(process.argv[2]||0),to=+(process.argv[3]||total),PORT=9890+Math.floor(from/10)%500;
fs.mkdirSync(frames,{recursive:true});
// render-audio.cpp always writes 30 analyses per second. Take a fresh
// window from its unprocessed synth stem on each intervening 60 Hz tick.
// Keep the original 1/30 s peak window and the 256-point oscilloscope.
function videoMeters(){
 const analyses=JSON.parse(fs.readFileSync(path.join(build,'meters.json'),'utf8'));
 if(analyses.length===total)return analyses;
 if(analyses.length*2!==total)throw Error('Unexpected meter rate');
 const wav=fs.readFileSync(path.join(build,'synth.wav'));
 const rate=wav.readUInt32LE(24),step=rate/c.FPS;
 if(rate!==48000||wav.readUInt16LE(22)!==2||wav.readUInt16LE(34)!==16||
    wav.toString('ascii',36,40)!=='data'||wav.length<44+4*total*step)
  throw Error('Expected the stereo 48 kHz PCM16 stem from render-audio.cpp');
 const samples=new Int16Array(wav.buffer,wav.byteOffset+44,(wav.length-44)/2);
 return Array.from({length:total},(_,f)=>{
  if(f%2===0)return analyses[f/2];
  const end=f*step;
  let left=0,right=0;
  for(let n=Math.max(0,end-2*step);n<end;n++){
   left=Math.max(left,Math.abs(samples[2*n]));
   right=Math.max(right,Math.abs(samples[2*n+1]));
  }
  const scope=Array.from({length:256},(_,i)=>Math.round(samples[2*(end-512+2*i)]*1000/32767)/1000);
  return [left/32767,right/32767,scope];
 });
}
const data={fps:c.FPS,duration:c.DURATION,bar:c.BAR,beat:c.B,presets:c.presets,presetAt:c.presetAt,ramps:c.ramps,notes:c.notes,cursor:c.cursor,captions:c.captions,camera:c.camera,
 specs:c.specs,drums:c.drums.filter(d=>d.type==='kicksample').map(d=>d.t),tunnels:c.tunnels,macros:c.macros,meters:videoMeters()};
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.png':'image/png','.json':'application/json'};
const server=http.createServer((req,res)=>{const u=(req.url||'/').split('?')[0];
 if(u==='/__promo.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(data))}
 if(u==='/__overlay.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(path.join(__dirname,'overlay.js')))}
 const f=path.resolve(root,'Web','.'+(u==='/'?'/index.html':u));if(!f.startsWith(path.join(root,'Web'))){res.writeHead(403);return res.end()}
 fs.readFile(f,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');
  if(u==='/'||u==='/index.html'){d=String(d).replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/,'').replace('<script src="schema.js">','<script src="/__overlay.js"></script><script src="schema.js">')}res.end(d)})});
(async()=>{await new Promise(r=>server.listen(PORT,'127.0.0.1',r));const b=await chromium.launch();
 try{const p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:1});const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.addInitScript(()=>localStorage.setItem('kricker.lang','es'));
  await p.goto('http://127.0.0.1:'+PORT+'/');await p.waitForFunction(()=>window.__promoReady===true,{},{timeout:60000});
  // snapshots of each module panel for the exploded-view intro (taken once, before any frame)
  { await p.evaluate(()=>{for(const id of ['ov','chassis','sheen'])document.getElementById(id).style.visibility='hidden';const cam=document.getElementById('cam');cam.style.transform='none';cam.style.filter='none';document.getElementById('instrument').style.webkitBoxReflect='none'});
    const list=[];for(const sel of ['.toolbar','.panel.filter','.panel.oscillators','#lfo1','#lfo2','#amp','#filter-env','.distortion','#keyboard']){const e=await p.$(sel);if(!e)continue;const bb=await e.boundingBox();if(!bb)continue;
     list.push({x:bb.x,y:bb.y,w:bb.width,h:bb.height,src:'data:image/png;base64,'+(await e.screenshot({type:'png'})).toString('base64')})}
    await p.evaluate(l=>{window.__shots=l;for(const id of ['ov','chassis','sheen'])document.getElementById(id).style.visibility='';document.getElementById('instrument').style.webkitBoxReflect=''},list) }
  const t0=Date.now();
  for(let f=from;f<to;f++){await p.evaluate(T=>window.__promoFrame(T),f/c.FPS);await p.screenshot({path:path.join(frames,String(f).padStart(5,'0')+'.jpg'),type:'jpeg',quality:93});
   if(f%150===0)console.log('frame',f,'/',total,((Date.now()-t0)/1000).toFixed(0)+'s')}
  if(errs.length)throw Error('page errors: '+errs.slice(0,5).join(' | '));
 }finally{await b.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
