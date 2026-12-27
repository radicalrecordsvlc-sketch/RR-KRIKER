// Renders the covers. Usage: node marketing/cover/ui-shot.cjs && node marketing/cover/render.cjs
const {chromium}=require('playwright'),path=require('node:path');
(async()=>{const b=await chromium.launch();for(const [f,w,h] of [['wide',1920,1080],['square',1080,1080]]){const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto('file://'+path.join(__dirname,'cover.html')+'?f='+f);await p.waitForTimeout(500);const out=path.join(__dirname,`RADICAL-KRICKER-cover-${f}.png`);await p.screenshot({path:out});console.log(out);await p.close()}await b.close()})();
