'use strict';
// Update banner. The C++ updater checks a signed manifest in the background; this only shows the result.
(function(){
 if(typeof hosted==='undefined'||!hosted)return;
 const bar=document.querySelector('nav.toolbar');if(!bar)return;
 const btn=document.createElement('button');btn.id='upd-btn';btn.hidden=true;btn.style.marginLeft='6px';bar.appendChild(btn);
 const css=document.createElement('style');css.textContent='#upd-btn.new{background:#6fb04f;color:#10140e;animation:licpulse 1.4s infinite}#upd-btn.err{background:#e0613a;color:#1c1a18}';document.head.appendChild(css);
 let info=null;
 function render(i){
  info=i;if(!i||!i.enabled||i.state==='idle'){btn.hidden=true;return}
  btn.hidden=false;btn.disabled=false;btn.className='';btn.title=i.message||'';
  if(i.state==='available'){btn.className='new';btn.textContent='ACTUALIZAR A '+i.latest}
  else if(i.state==='downloading'){btn.textContent='DESCARGANDO…';btn.disabled=true}
  else if(i.state==='installing'){btn.textContent='INSTALANDO…';btn.disabled=true}
  else if(i.state==='done'){btn.textContent='ACTUALIZADO · REINICIA EL DAW';btn.disabled=true}
  else{btn.className='err';btn.textContent='REINTENTAR ACTUALIZACIÓN';btn.title=i.message||''}
 }
 async function refresh(){if(document.hidden)return;try{render(await call('updateInfo'))}catch(e){}}
 btn.addEventListener('click',async()=>{if(info&&info.state==='available')render(await call('updateInstall'));else if(info&&info.state==='error')render(await call('updateInstall'))});
 setInterval(refresh,4000);refresh();
})();
