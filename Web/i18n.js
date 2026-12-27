'use strict';
// ES/EN switch. The interface is written in Spanish; this translates text, tooltips and labels to English
// on the fly (including text the plugin updates later) and restores Spanish when switched back.
(function(){
 const EN={
 'CONECTANDO MOTOR…':'CONNECTING ENGINE…','VISTA PREVIA · SIN MOTOR':'PREVIEW · NO ENGINE',
 'Arrastra un potenciómetro · Shift: ajuste fino · Doble clic: valor inicial':'Drag a knob · Shift: fine adjust · Double-click: reset',
 'Preset anterior':'Previous preset','Preset siguiente':'Next preset','Preset de fábrica':'Factory preset','Tamaño de interfaz':'Interface size',
 'División LFO 1':'LFO 1 division','División LFO 2':'LFO 2 division','Envolvente de amplitud':'Amplitude envelope','Envolvente de filtro':'Filter envelope',
 'Medidor de salida estéreo':'Stereo output meter','Modo de voces':'Voice mode','Motor de osciladores':'Oscillator engine','Osciloscopio de salida':'Output scope',
 'Respuesta aproximada del filtro':'Approximate filter response','Teclado de preescucha':'Preview keyboard','Ayuda':'Help',
 'MONO: conserva las envolventes y desliza solo las notas solapadas':'MONO: keeps envelopes and slides only overlapping notes',
 'El sonido empieza en INIT.':'The sound starts at INIT.',
 'El motor optimizado trabaja sin búfer de retardo añadido, con respuesta rápida del cutoff y el mismo recorrido logarítmico de CUT. Las ondas y los tiempos de las envolventes se conservan. Clean 2x utiliza un filtro IIR de salida en vez del FIR antiguo; puede variar ligeramente la fase y los agudos. La latencia de monitorización sigue dependiendo de FL Studio y la tarjeta.':'The optimised engine adds no delay buffer, with fast cutoff response and the same logarithmic CUT travel. Waveforms and envelope times are preserved. Clean 2x uses an IIR output filter instead of the old FIR; phase and treble may vary slightly. Monitoring latency still depends on your DAW and sound card.',
 'INIT deja una sierra en OSC1, filtro abierto y efectos apagados. Mezcla OSC2 con OSC MIX. Suma el suboscilador con AMT. FM se escucha con la mezcla hacia OSC2.':'INIT leaves a saw on OSC1, an open filter and effects off. Blend OSC2 with OSC MIX. Add the sub oscillator with AMT. FM is heard with the mix towards OSC2.',
 'Arrastra los potenciómetros verticalmente, usa la rueda o las flechas. Shift afina el movimiento y doble clic restaura el valor. Haz clic derecho en un potenciómetro para escribir su valor. LINK une la edición de las dos ADSR.':'Drag knobs vertically, or use the wheel or arrow keys. Shift gives fine control and double-click restores the value. Right-click a knob to type its value. LINK ties the two ADSRs together.',
 'Portamento: selecciona MONO y sube GLIDE (por ejemplo 120 ms). Con LEGATO apagado desliza entre notas; con LEGATO encendido enlaza solo notas solapadas, sin reiniciar ADSR ni LFO. Usa notas normales del Piano Roll: las notas especiales Slide de FL Studio son para plugins nativos.':'Portamento: select MONO and raise GLIDE (for example 120 ms). With LEGATO off it glides between notes; with LEGATO on it links only overlapping notes without restarting ADSR or LFO. Use normal Piano Roll notes: FL Studio\'s special Slide notes are for native plugins.',
 'SYNC sigue el tempo del host; SPD se usa sin sincronización. En la aplicación independiente se usan 140 BPM. MOD WHEEL añade profundidad al LFO1. Pitch bend: ±2 semitonos. Pedal CC64 y PANIC disponibles.':'SYNC follows the host tempo; SPD is used when sync is off. The standalone app uses 140 BPM. MOD WHEEL adds depth to LFO1. Pitch bend: ±2 semitones. Sustain pedal (CC64) and PANIC are available.',
 'SIZE cambia el tamaño de la ventana y guarda tu elección. FIT adapta la vista a la pantalla. Los indicadores MIDI y AUDIO y los medidores estéreo responden al motor.':'SIZE changes the window size and remembers your choice. FIT fits the view to the screen. The MIDI and AUDIO indicators and the stereo meters follow the engine.',
 'Classic Digital conserva discontinuidades y aliasing deliberado. Clean 2x utiliza PolyBLEP y sobremuestreo. Recreación independiente inspirada en Wasp; fidelidad sonora exacta pendiente de medición A/B.':'Classic Digital keeps discontinuities and deliberate aliasing. Clean 2x uses PolyBLEP and oversampling. Independent recreation inspired by Wasp; exact sonic fidelity still pending A/B measurement.',
 'No afiliado a Image-Line. Código y licencias incluidos en el paquete.':'Not affiliated with Image-Line. Source code and licences included in the package.',
 // licence panel
 'Pega aquí tu clave de Payhip':'Paste your Payhip key here','Clave de licencia':'Licence key','Licencia':'Licence',
 'DEMO 7 DÍAS':'7-DAY DEMO','ACTIVAR CON CLAVE DE LICENCIA':'ACTIVATE WITH LICENCE KEY','COMPRAR LICENCIA':'BUY LICENCE','DESACTIVAR EN ESTE EQUIPO':'DEACTIVATE ON THIS COMPUTER','CERRAR':'CLOSE','ACTIVAR':'ACTIVATE','COMPRAR':'BUY',
 'RADICAL KRICKER · LICENCIA':'RADICAL KRICKER · LICENCE','LICENCIA':'LICENCE','EMPEZAR':'START','ACTIVAR LICENCIA':'ACTIVATE LICENCE',
 'Bienvenido: elige cómo quieres empezar (el sonido está silenciado hasta entonces)':'Welcome: choose how you want to start (audio is muted until then)',
 'Licencia activa':'Licence active','Licencia activa (sin poder comprobarla en línea; margen de 14 días)':'Licence active (cannot be checked online; 14-day grace period)','Modo demo':'Demo mode',
 'La demo ha terminado: el sonido está silenciado':'The demo has ended: audio is muted','Hay que verificar la licencia: conéctate a Internet':'The licence must be verified: connect to the Internet',
 'Licencia no válida en este equipo: el sonido está silenciado':'Licence not valid on this computer: audio is muted','La licencia ha caducado: el sonido está silenciado':'The licence has expired: audio is muted','Sin licencia (versión abierta)':'No licence (open build)',
 'Escribe la clave completa.':'Enter the full key.','Licencia activada. ¡Gracias!':'Licence activated. Thank you!','Licencia desactivada en este equipo.':'Licence deactivated on this computer.',
 'Activando…':'Activating…','Desactivando…':'Deactivating…','Iniciando demo…':'Starting demo…',
 'Esta licencia ya está activada en otro equipo. Desactívala allí o escribe a soporte.':'This licence is already active on another computer. Deactivate it there or contact support.',
 'Clave no válida o reembolsada.':'Invalid or refunded key.','Esta clave es de otra edición.':'This key belongs to another edition.','La licencia ha caducado.':'The licence has expired.',
 'El servicio de licencias no responde. Inténtalo más tarde.':'The licence service is not responding. Try again later.','No se pudo completar la operación.':'The operation could not be completed.',
 'No se pudo desactivar. Comprueba la conexión.':'Could not deactivate. Check your connection.',
 // updater
 'DESCARGANDO…':'DOWNLOADING…','INSTALANDO…':'INSTALLING…','ACTUALIZADO · REINICIA EL DAW':'UPDATED · RESTART THE DAW','ERROR DE ACTUALIZACIÓN':'UPDATE ERROR','REINTENTAR ACTUALIZACIÓN':'RETRY UPDATE','Actualización obligatoria':'Update required','ACTUALIZAR AHORA':'UPDATE NOW','Seguir sin actualizar (solo esta sesión)':'Continue without updating (this session only)',
 'La descarga no es válida. Se reintentará más tarde.':'The download is not valid. It will be retried later.',
 'No se pudo instalar la actualización (¿has cancelado la contraseña?).':'The update could not be installed (did you cancel the password prompt?).',
 'No se pudo iniciar el instalador (¿has cancelado el aviso de administrador?).':'The installer could not start (did you cancel the administrator prompt?).'};
 const RX=[[/^ACTUALIZAR A (.+)$/,'UPDATE TO $1'],[/^Hay una versión nueva \((.*)\)\. Para seguir usando el plugin hay que instalarla: tarda un minuto y después reinicias el DAW\.$/,'A new version ($1) is out. To keep using the plugin, install it: it takes a minute, then restart the DAW.'],[/^Descargando (.+)…$/,'Downloading $1…'],[/^Instalando (.+)…$/,'Installing $1…'],
  [/^Actualización (.+) lista: se aplicará al cerrar el DAW\.$/,'Update $1 ready: it will apply when you close the DAW.'],
  [/^(.*) · quedan (?:(\d+) días? y )?(\d+) h$/,(m,a,d,h)=>a.replace(/^Modo demo$/,'Demo mode')+' · '+(d?d+(d==1?' day':' days')+' ':'')+h+' h left'],
  [/^(.*) · quedan (\d+) días?$/,(m,a,n)=>a.replace(/^Modo demo$/,'Demo mode')+' · '+n+(n==1?' day':' days')+' left'],
  [/^(.*) · caduca el (.+)$/,(m,a,d)=>tr(a)+' · expires '+d],
  [/^Tamaño elegido: (.+)$/,'Chosen size: $1'],[/ · Se aplica en el plugin$/,' · Applied in the plugin'],[/ · Activa MONO para deslizar notas$/,' · Enable MONO to glide notes'],
  [/ · Doble clic: INIT · Clic derecho: escribir valor$/,' · Double-click: INIT · Right-click: type value'],
  [/^(.*) Se aplicará al reiniciar el plugin\.$/,(m,a)=>tr(a)+' It will apply when the plugin restarts.']];
 function tr(s){const t=s.trim();if(!t)return s;if(EN[t])return s.replace(t,EN[t]);for(const[r,v]of RX){if(r.test(t)){return s.replace(t,t.replace(r,v))}}return s}
 let lang=localStorage.getItem('kricker.lang')||((navigator.language||'es').toLowerCase().startsWith('es')?'es':'en'),busy=false;
 const orig=new WeakMap(),attrs=['aria-label','title','placeholder'];
 function textNode(n){if(lang!=='en')return;const t=tr(n.data);if(t!==n.data){orig.set(n,n.data);n.data=t}}
 function attrsOf(e){if(lang!=='en')return;for(const a of attrs){const v=e.getAttribute&&e.getAttribute(a);if(!v)continue;const t=tr(v);if(t!==v){const k='data-es-'+a;if(!e.hasAttribute(k))e.setAttribute(k,v);e.setAttribute(a,t)}}}
 function walk(root){const w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);let n=w.currentNode;
  do{if(n.nodeType===3)textNode(n);else attrsOf(n)}while(n=w.nextNode())}
 function restore(){busy=true;const w=document.createTreeWalker(document.body,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){if(n.nodeType===3){if(orig.has(n)){n.data=orig.get(n);orig.delete(n)}}else for(const a of attrs){const k='data-es-'+a;if(n.hasAttribute(k)){n.setAttribute(a,n.getAttribute(k));n.removeAttribute(k)}}}busy=false}
 const obs=new MutationObserver(ms=>{if(busy||lang!=='en')return;busy=true;for(const m of ms){if(m.type==='characterData')textNode(m.target);else if(m.type==='attributes')attrsOf(m.target);else for(const a of m.addedNodes){if(a.nodeType===3)textNode(a);else if(a.nodeType===1)walk(a)}}busy=false});
 function set(l){lang=l;localStorage.setItem('kricker.lang',l);document.documentElement.lang=l;sel&&(sel.value=l);
  if(l==='en'){busy=true;walk(document.body);busy=false}else restore()}
 let sel=null;
 const bar=document.querySelector('header .serial')||document.querySelector('nav.toolbar');  // header: keeps the toolbar free for DEMO/UPDATE
 if(bar){sel=document.createElement('select');sel.id='lang-select';sel.setAttribute('aria-label','Language');sel.title='Language / Idioma';sel.innerHTML='<option value="es">ES</option><option value="en">EN</option>';
  sel.addEventListener('change',()=>set(sel.value));bar.appendChild(sel)}
 obs.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
 window.KRICKER_I18N={set,tr,get:()=>lang};
 set(lang);
})();
