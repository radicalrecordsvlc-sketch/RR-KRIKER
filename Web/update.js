'use strict';
// Updates. The C++ updater checks a signed manifest in the background; this only shows the result.
// Updates are mandatory: while a newer version is on offer the plugin is covered by this screen (and the audio is muted
// in C++) until it is installed. If the download or install fails, the user may retry or carry on for this session only.
(function(){
 if(typeof hosted==='undefined'||!hosted)return;
 const bar=document.querySelector('nav.toolbar');if(!bar)return;
 const btn=document.createElement('button');btn.id='upd-btn';btn.hidden=true;btn.style.marginLeft='6px';bar.appendChild(btn);
 const css=document.createElement('style');css.textContent=`#upd-btn.new{background:#6fb04f;color:#10140e;animation:licpulse 1.4s infinite}#upd-btn.err{background:#e0613a;color:#1c1a18}
 #upd-gate{position:fixed;inset:0;z-index:2147482000;display:none;align-items:center;justify-content:center;background:rgba(6,4,6,.86);backdrop-filter:blur(3px)}
 #upd-gate.open{display:flex;animation:kr-fade .2s ease-out}
 #upd-card{width:min(520px,86vw);padding:26px 30px 24px;border:1px solid #ff1f3a66;border-radius:14px;background:radial-gradient(ellipse at 50% 0,#ff1f3a22,transparent 70%),linear-gradient(#17090e,#0b0709);color:#f4f5f8;font:13px/1.5 -apple-system,'Segoe UI',Arial,sans-serif;box-shadow:0 24px 70px #000,0 0 40px #ff1f3a1f;text-align:center;animation:kr-dialog .3s cubic-bezier(.16,1,.3,1)}
 #upd-card small{display:block;letter-spacing:.32em;font-size:10px;font-weight:700;color:#ff546a;margin-bottom:8px}
 #upd-card h3{margin:0 0 8px;font-size:21px;letter-spacing:.06em}
 #upd-card p{margin:0 0 16px;color:#c9cbd3}
 #upd-go{min-width:230px;padding:12px 18px;border-radius:9px;border:0;background:linear-gradient(90deg,#99001a,#ff1f3a);color:#fff;font-weight:800;letter-spacing:.14em;font-size:12px;cursor:pointer;box-shadow:0 6px 22px #ff1f3a44}
 #upd-go:disabled{opacity:.75;cursor:default}
 #upd-bar{height:3px;margin:16px auto 0;width:70%;border-radius:2px;background:#2a1015;overflow:hidden;display:none}
 #upd-bar i{display:block;height:100%;width:40%;background:#ff1f3a;animation:upd-run 1.1s cubic-bezier(.45,0,.55,1) infinite}
 @keyframes upd-run{from{transform:translateX(-100%)}to{transform:translateX(250%)}}
 #upd-msg{min-height:18px;margin-top:12px;color:#ff8a65;font-size:12px}
 #upd-skip{margin-top:10px;background:none;border:0;color:#8c93a4;font-size:11px;text-decoration:underline;cursor:pointer;display:none}`;
 document.head.appendChild(css);
 const gate=document.createElement('div');gate.id='upd-gate';gate.setAttribute('role','dialog');gate.setAttribute('aria-modal','true');
 gate.innerHTML='<div id="upd-card"><small>RADICAL KRICKER</small><h3 id="upd-title">Actualización obligatoria</h3><p id="upd-text"></p><button id="upd-go"></button><div id="upd-bar"><i></i></div><div id="upd-msg"></div><button id="upd-skip">Seguir sin actualizar (solo esta sesión)</button></div>';
 document.body.appendChild(gate);
 const $u=id=>document.getElementById(id);let info=null,timer=0;
 // the gate swallows every key so nothing reaches the panel or the on-screen keyboard behind it
 gate.addEventListener('keydown',e=>e.stopPropagation());
 function renderGate(i){const open=!!(i&&i.enabled&&i.mandatory);gate.classList.toggle('open',open);document.body.classList.toggle('upd-locked',open);if(!open)return;
  const busy=i.state==='downloading'||i.state==='installing';
  $u('upd-text').textContent='Hay una versión nueva ('+(i.latest||'')+'). Para seguir usando el plugin hay que instalarla: tarda un minuto y después reinicias el DAW.';
  $u('upd-go').textContent=i.state==='downloading'?'DESCARGANDO…':i.state==='installing'?'INSTALANDO…':i.state==='error'?'REINTENTAR ACTUALIZACIÓN':'ACTUALIZAR AHORA';
  $u('upd-go').disabled=busy;$u('upd-bar').style.display=busy?'block':'none';$u('upd-msg').textContent=i.state==='error'?(i.message||''):'';$u('upd-skip').style.display=i.canSkip?'inline-block':'none';
  if(!busy&&document.activeElement!==$u('upd-go'))$u('upd-go').focus({preventScroll:true})}
 function render(i){
  info=i;renderGate(i);if(!i||!i.enabled||i.state==='idle'||i.mandatory){btn.hidden=true;schedule();return}
  btn.hidden=false;btn.disabled=false;btn.className='';btn.title=i.message||'';
  if(i.state==='available'){btn.className='new';btn.textContent='ACTUALIZAR A '+i.latest}
  else if(i.state==='downloading'){btn.textContent='DESCARGANDO…';btn.disabled=true}
  else if(i.state==='installing'){btn.textContent='INSTALANDO…';btn.disabled=true}
  else if(i.state==='done'){btn.textContent='ACTUALIZADO · REINICIA EL DAW';btn.disabled=true}
  else{btn.className='err';btn.textContent='REINTENTAR ACTUALIZACIÓN';btn.title=i.message||''}
  schedule()}
 // every 4 s normally; every second while the gate shows progress
 function schedule(){clearTimeout(timer);timer=setTimeout(refresh,info&&info.mandatory?1000:4000)}
 async function refresh(){if(document.hidden){schedule();return}try{render(await call('updateInfo'))}catch(e){schedule()}}
 const install=async()=>{if(info&&(info.state==='available'||info.state==='error'))render(await call('updateInstall'))};
 btn.addEventListener('click',install);$u('upd-go').addEventListener('click',install);
 $u('upd-skip').addEventListener('click',async()=>render(await call('updateSkip')));
 window.KRICKER_UPDATE={render};
 refresh();
})();
