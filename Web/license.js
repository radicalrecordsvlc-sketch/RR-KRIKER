'use strict';
// Licence panel (Payhip key activation). Talks to the plugin through native functions; the network
// work happens in C++. If licensing is disabled in this build the whole panel stays hidden.
(function(){
 if(typeof hosted==='undefined'||!hosted)return;
 const css=document.createElement('style');
 css.textContent=`#lic-btn{margin-left:6px}#lic-btn.warn{background:#e0613a;color:#1c1a18;animation:licpulse 1.4s infinite}#lic-btn.ok{box-shadow:0 0 0 1px #6fb04f inset}
 @keyframes licpulse{50%{opacity:.55}}
 #lic-overlay{position:absolute;inset:0;z-index:50;display:none;align-items:center;justify-content:center;background:rgba(10,10,14,.78)}
 #lic-overlay.open{display:flex}
 #lic-box{width:560px;padding:26px 30px;border:1px solid #3a3d4a;border-radius:10px;background:linear-gradient(#272a33,#1c1e25);color:#e0e8e0;font:14px/1.45 'Segoe UI',sans-serif;box-shadow:0 20px 60px #000}
 #lic-box h3{margin:0 0 4px;font-size:20px;letter-spacing:.12em;color:#e7ad83}
 #lic-state{margin:10px 0 14px;padding:10px 12px;border-radius:6px;background:#15171c;border-left:4px solid #6fb04f}
 #lic-state.bad{border-color:#e0613a}#lic-state.mid{border-color:#e7ad83}
 #lic-msg{min-height:20px;margin:8px 0;color:#bad4a0}#lic-msg.bad{color:#ff8a65}
 #lic-key{width:100%;box-sizing:border-box;padding:10px;font:15px Consolas,monospace;letter-spacing:.06em;text-transform:uppercase;background:#101217;color:#fff;border:1px solid #444a5a;border-radius:6px}
 #lic-actions{display:flex;gap:10px;margin-top:12px;flex-wrap:wrap}#lic-actions button{padding:9px 16px}`;
 document.head.appendChild(css);
 const bar=document.querySelector('nav.toolbar');if(!bar)return;
 const btn=document.createElement('button');btn.id='lic-btn';btn.textContent='LICENCIA';btn.hidden=true;bar.appendChild(btn);
 const overlay=document.createElement('div');overlay.id='lic-overlay';
 overlay.innerHTML=`<div id="lic-box" role="dialog" aria-label="Licencia"><h3>RADICAL KRICKER · LICENCIA</h3><div id="lic-state"></div>
 <input id="lic-key" type="text" autocomplete="off" spellcheck="false" placeholder="Pega aquí tu clave de Payhip" aria-label="Clave de licencia"><div id="lic-msg"></div>
 <div id="lic-actions"><button id="lic-demo">DEMO 7 DÍAS</button><button id="lic-activate">ACTIVAR CON CLAVE DE LICENCIA</button><button id="lic-buy">COMPRAR LICENCIA</button><button id="lic-deactivate">DESACTIVAR EN ESTE EQUIPO</button><button id="lic-close">CERRAR</button></div></div>`;
 document.getElementById('instrument').appendChild(overlay);
 const $l=id=>document.getElementById(id);let info=null,timer=null;
 // Typing a key must never play notes from the computer keyboard.
 for(const type of['keydown','keyup','keypress'])$l('lic-key').addEventListener(type,e=>e.stopPropagation());
 const text={welcome:'Bienvenido: elige cómo quieres empezar (el sonido está silenciado hasta entonces)',licensed:'Licencia activa',grace:'Licencia activa (sin poder comprobarla en línea; margen de 14 días)',demo:'Modo demo',demo_expired:'La demo ha terminado: el sonido está silenciado',
  needs_online:'Hay que verificar la licencia: conéctate a Internet',revoked:'Licencia no válida en este equipo: el sonido está silenciado',term_ended:'La licencia ha caducado: el sonido está silenciado',open:'Sin licencia (versión abierta)'};
 // Compact counter: "6D 11H", "11H" on the last day; older plugin builds only send whole days.
 function demoLeft(i){const h=i.demoHoursLeft;if(typeof h!=='number')return i.demoDaysLeft+' d';const d=Math.floor(h/24),r=h%24;return d?d+'D '+r+'H':r+'H'}
 function render(i){
  info=i;if(!i||!i.enabled){btn.hidden=true;overlay.classList.remove('open');return}
  btn.hidden=false;const bad=i.blocked,demo=i.state==='demo',welcome=i.state==='welcome';
  btn.className=bad||demo?'warn':'ok';btn.textContent=welcome?'EMPEZAR':demo?('DEMO · '+demoLeft(i)):(bad?'ACTIVAR LICENCIA':'LICENCIA');
  let line=text[i.state]||i.state;
  if(i.state==='demo'){const h=i.demoHoursLeft;line+=typeof h!=='number'?' · quedan '+i.demoDaysLeft+(i.demoDaysLeft===1?' día':' días'):' · quedan '+(h>=24?Math.floor(h/24)+(h<48?' día':' días')+' y ':'')+(h%24)+' h'}
  if(i.expiresAt>0&&!bad)line+=' · caduca el '+new Date(i.expiresAt).toLocaleDateString();
  $l('lic-demo').hidden=!welcome;$l('lic-demo').disabled=!!i.busy;$l('lic-close').hidden=welcome;
  if(welcome&&!overlay.classList.contains('open'))open();
  const st=$l('lic-state');st.textContent=line;st.className=welcome?'mid':bad?'bad':(demo||i.state==='grace'?'mid':'');
  const msg=$l('lic-msg');msg.textContent=i.message||'';msg.className=/no es|no válida|ya está|otra edición|caduc|sin conexión|no responde|no se pudo/i.test(i.message||'')?'bad':'';
  $l('lic-buy').hidden=!i.canBuy;$l('lic-deactivate').hidden=!(i.state==='licensed'||i.state==='grace');
  $l('lic-activate').disabled=!!i.busy;$l('lic-deactivate').disabled=!!i.busy;
  const licensed=i.state==='licensed'||i.state==='grace';$l('lic-key').hidden=licensed;$l('lic-activate').hidden=licensed;
 }
 async function refresh(){if(document.hidden)return;try{render(await call('licenseInfo'))}catch(e){}}
 function open(){overlay.classList.add('open');refresh();clearInterval(timer);timer=setInterval(refresh,1200);setTimeout(()=>$l('lic-key').focus(),50)}
 function close(){overlay.classList.remove('open');clearInterval(timer);timer=setInterval(refresh,15000)}
 btn.addEventListener('click',open);$l('lic-close').addEventListener('click',close);
 $l('lic-activate').addEventListener('click',async()=>{const key=$l('lic-key').value.trim();if(key.length<8){$l('lic-msg').textContent='Escribe la clave completa.';$l('lic-msg').className='bad';return}render(await call('licenseActivate',key))});
 $l('lic-key').addEventListener('keydown',e=>{if(e.key==='Enter')$l('lic-activate').click();if(e.key==='Escape'&&!(info&&info.state==='welcome'))close()});
 $l('lic-demo').addEventListener('click',async()=>{render(await call('licenseStartDemo'));setTimeout(()=>{if(info&&info.state==='demo')close()},900)});
 $l('lic-deactivate').addEventListener('click',async()=>{render(await call('licenseDeactivate'))});
 $l('lic-buy').addEventListener('click',()=>call('licenseBuy'));
 timer=setInterval(refresh,15000);
 refresh().then(()=>{if(info&&info.enabled&&info.blocked)open()});
 window.STING_LICENSE={render,open,close,info:()=>info};
})();
