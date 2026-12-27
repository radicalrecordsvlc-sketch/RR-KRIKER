const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const web='/home/user/RR-KRIKER/Web';
const presets=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=process.argv[3];
const server=http.createServer((q,r)=>{const f=path.join(web,q.url==='/'?'index.html':q.url);fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.setHeader('Content-Type',f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.png')?'image/png':'text/html');r.end(d)})}).listen(9890);
const shots=[{name:'shot1',p:0,notes:[48,60,63,67],peak:.62,shape:'saw'},{name:'shot2',p:2,notes:[57,64,69],peak:.5,shape:'sin'},{name:'shot3',p:4,notes:[52,64],peak:.8,shape:'sq'},{name:'shot4',p:5,notes:[55,62,67,70],peak:.55,shape:'saw'}];
(async()=>{const b=await chromium.launch();
for(const s of shots){const c=await b.newContext({viewport:{width:1180,height:820},deviceScaleFactor:2,locale:'es-ES'});
 const scope=[...Array(256)].map((_,i)=>{const ph=(i/256*3)%1;return .28*(s.shape==='saw'?2*ph-1:s.shape==='sq'?(ph<.5?1:-1)*.8:Math.sin(ph*6.283))*(0.8+.2*Math.sin(i/40))});
 const snap={...presets[s.p],tempo:140,voices:s.notes.length,patch:8+s.p,peak:s.peak,peakL:s.peak,peakR:s.peak*.92,midiActivity:1,scope,notes:s.notes};
 await c.addInitScript(snap=>{window.KRICKER_INTRO_MODE='off';const cb=new Map();window.__JUCE__={backend:{addEventListener:(id,fn)=>cb.set(id,fn),emitEvent:(id,p)=>{if(id!=='__juce__invoke')return;let result=true;
  if(p.name==='snapshot')result=snap;else if(p.name==='updateInfo')result={enabled:true,state:'idle'};else if(p.name.startsWith('license'))result={enabled:true,state:'licensed',mode:'licensed',licensed:true,active:true};
  setTimeout(()=>cb.get('__juce__complete')?.({promiseId:p.resultId,result}),2)}}}},snap);
 const pg=await c.newPage();await pg.goto('http://127.0.0.1:9890/');await pg.addStyleTag({content:'#kr-grip{display:none!important}'});await pg.waitForTimeout(900);
 await pg.screenshot({path:path.join(out,s.name+'.png')});await c.close()}
await b.close();server.close()})();
