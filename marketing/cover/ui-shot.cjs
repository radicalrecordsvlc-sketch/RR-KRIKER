// Renders the real plugin UI (Web/) with NEWSTYLE 4 loaded, for the cover. Usage: node marketing/cover/ui-shot.cjs
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const root=path.resolve(__dirname,'../..'),out=path.join(__dirname,'ui-newstyle.png');
const xml=fs.readFileSync(path.join(root,'Presets/Radical/Newstyle 4.stingpreset'),'latin1');const params={};for(const m of xml.matchAll(/<PARAM id="(\w+)" value="([-\d.eE+]+)"\/>/g))params[m[1]]=+m[2];
const server=http.createServer((req,res)=>{const file=path.resolve(root,'Web','.'+((req.url||'/')==='/'?'/index.html':req.url));fs.readFile(file,(e,d)=>{if(e){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.css':'text/css'})[path.extname(file)]||'application/octet-stream');res.end(d)})});
(async()=>{await new Promise(r=>server.listen(9883,'127.0.0.1',r));const b=await chromium.launch();const page=await b.newPage({viewport:{width:1180,height:820},deviceScaleFactor:2});
 const scope=Array.from({length:256},(_,i)=>{const p=(i*3/256)%1;return .32*(2*p-1)*Math.exp(-((i%86)/86)*.4)});
 await page.addInitScript(({params,scope})=>{localStorage.setItem('kricker.lang','en');const cb=new Map();
  window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;let r=true;
   if(p.name==='snapshot')r=Object.assign({tempo:160,voices:3,patch:11,peak:.72,peakL:.74,peakR:.69,midiActivity:1,scope},params);
   if(p.name.startsWith('license'))r={enabled:false};if(p.name==='updateInfo')r={enabled:false,state:'idle'};
   setTimeout(()=>cb.get('__juce__complete')?.({promiseId:p.resultId,result:r}),0)}}}},{params,scope});
 await page.goto('http://127.0.0.1:9883');await page.waitForTimeout(1800);await page.screenshot({path:out});console.log(out);await b.close();server.close()})();
