const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');const dir=process.argv[2];
const server=http.createServer((q,r)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.setHeader('Content-Type',f.endsWith('.html')?'text/html':'image/png');r.end(d)})}).listen(9891);
const slides=[
 {f:'KRICKER-Demo-1.png',img:'shot1.png',h:'Pruébalo gratis<br>7 días',s:'El plugin completo, sin funciones recortadas',b:'Todos los controles y los 14 presets|Guarda tus propios sonidos|VST3 y Standalone'},
 {f:'KRICKER-Demo-2.png',img:'demo-welcome.png',h:'Empieza en<br>tres pasos',s:'Instala, abre y elige DEMO 7 DÍAS',b:'No necesitas clave de licencia|Los 7 días cuentan desde que pulsas|Ves el tiempo que te queda'},
 {f:'KRICKER-Demo-3.png',img:'shot3.png',h:'El sonido newstyle<br>en tu DAW',s:'Sintetizador polifónico de Radical Records',b:'2 osciladores + sub, FM, ring y PWM|Seis modos de filtro y distorsión|16 voces, o mono con glide y legato'},
 {f:'KRICKER-Demo-4.png',img:'demo-running.png',h:'¿Te convence?<br>Quédatelo',s:'Actívalo sin volver a instalar nada',b:'Compra tu clave y pégala en el plugin|Licencia de por vida, pago único|Actualizaciones incluidas'}];
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
for(const s of slides){await p.goto('http://127.0.0.1:9891/slide.html?'+new URLSearchParams({h:s.h,s:s.s,b:s.b,img:s.img}));await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.join(dir,s.f)})}
const c=await b.newPage({viewport:{width:1600,height:1600}});await c.goto('http://127.0.0.1:9891/cover.html');await c.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await c.screenshot({path:path.join(dir,'KRICKER-Demo-portada.png')});
await b.close();server.close()})();
