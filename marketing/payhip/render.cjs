const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const dir=process.argv[2];
const server=http.createServer((q,r)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'image/png');r.end(d)})}).listen(9891);
const slides=[
 {f:'KRICKER-Payhip-1.png',img:'shot1.png',h:'El sonido newstyle<br>en tu DAW',s:'Sintetizador polifónico de Radical Records',b:'2 osciladores + sub, FM, ring y PWM|16 voces, o mono con glide y legato|14 presets, 6 de ellos NEWSTYLE'},
 {f:'KRICKER-Payhip-2.png',img:'shot2.png',h:'Filtros con<br>carácter',s:'Seis modos con su propia envolvente',b:'LP, LP Fat, notch, BP y HP|Dos LFO sincronizables al tempo|ADSR de amplitud y de filtro'},
 {f:'KRICKER-Payhip-3.png',img:'shot3.png',h:'Pegada<br>sin latencia',s:'Cada nota suena en su muestra exacta',b:'Distorsión con drive y tono|Motor Classic Digital o Clean 2x|Interfaz escalable del 70 al 150 %'},
 {f:'KRICKER-Payhip-4.png',img:'shot4.png',h:'Listo para<br>producir',s:'VST3 y Standalone',b:'Windows y macOS (Intel y Apple Silicon)|Actualizaciones automáticas|Interfaz en español e inglés'}];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
for(const s of slides){await p.goto('http://127.0.0.1:9891/slide.html?'+new URLSearchParams({h:s.h,s:s.s,b:s.b,img:s.img}));await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(dir,s.f)})}
const c=await b.newPage({viewport:{width:1600,height:1600}});await c.goto('http://127.0.0.1:9891/cover.html');await c.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await c.screenshot({path:path.join(dir,'KRICKER-Payhip-portada.png')});
await b.close();server.close()})();
