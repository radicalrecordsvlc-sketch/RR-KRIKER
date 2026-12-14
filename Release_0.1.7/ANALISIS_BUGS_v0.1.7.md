# RADICAL KRICKER 0.1.7 — análisis de código y bugs

Análisis estático del código fuente del zip, más pruebas de DSP ejecutadas en Linux (GCC).
No se ha podido compilar ni ejecutar el plugin en Windows ni probarlo en FL Studio, así que la causa del bug de la ventana en blanco es una conclusión por lectura de código, no una reproducción.

## Estado del paquete
- Los 3574 hashes de `MANIFEST_SHA256.json` coinciden con los archivos.
- `DspQA`: 47 de 47 pruebas pasan (compilado con GCC, ver B8).
- No se ejecutaron en Linux: `PluginQA`, `Vst3QA`, `EditorReuse` (necesitan Windows y WebView2) ni `CompatibilityQA` (B8).

## B1 — CRÍTICO: ventana en blanco al cerrar y reabrir en FL Studio

**Síntoma:** al cerrar el editor con la X y volver a abrirlo, la ventana queda en blanco y tarda mucho.

**Causa probable (por lectura de código):**
1. La 0.1.7 conserva un único WebView2 por instancia. Al cerrar, `~StingEditor` llama a `detach()`, que mueve la vista a una ventana oculta (`parking`). Al reabrir la vuelve a enlazar al editor nuevo (`Plugin.cpp`, `StingUiSession`).
2. En Windows, el wrapper VST3 de JUCE cierra el editor así (`juce_audio_plugin_client_VST3.cpp`, `removed()`, línea ~2022): primero `component->removeFromDesktop()` y después `component = nullptr`.
3. `removeFromDesktop()` destruye el HWND del editor. Windows destruye también sus ventanas hijas, entre ellas la del WebView2.
4. Cuando por fin se ejecuta `~StingEditor` y `detach()`, el controlador ya está muerto. El parche de JUCE en `componentPeerChanged` llama a `put_ParentWindow(parking)`. Ese fallo se ignora (`if (SUCCEEDED(...))`), así que nunca hay aviso ni recuperación.
5. La próxima apertura reutiliza ese controlador muerto y el resultado es un lienzo en blanco permanente.

**Por qué los tests pasan:** `Tests/EditorReuseQA.h` crea el editor como ventana temporal y lo borra con `editor.reset()`. Ahí el destructor corre antes de que se destruya el HWND, que es el orden contrario al de FL. Lo dice también `QA/ESTADO.md`: «se ha simulado la destrucción real de ventanas del host; no se ha medido manualmente dentro de FL».

**Agravantes en el mismo camino (`ThirdParty/JUCE/.../juce_WebBrowserComponent_windows.cpp`, `createWebView`):**
- El callback de `CreateCoreWebView2Controller` ignora el `HRESULT`. Si falla, `webViewController` queda nulo y `handleAsyncUpdate` vuelve a llamar a `createWebView` sin límite ni espera. Es un posible bucle de reintentos con la ventana en blanco.
- No hay vigilancia: nada detecta que la interfaz no pinta y la reconstruye. `uiFrame` ya cuenta fotogramas y podría usarse para eso.
- Lo mismo ocurre si se cierra el editor antes de que termine la creación asíncrona del WebView2.

**Eslabón sin verificar:** todo el diagnóstico depende de que un controlador WebView2 deje de ser utilizable cuando se destruye el HWND padre sin llamar antes a `Close()`. Es el comportamiento documentado y habitual, pero no se ha comprobado aquí con este binario.

**Descartado en la parte web (`Web/app.js`):** el `snapshot` nativo devuelve `null` si la vista aún no está visible (`!isShowing()`). El JS lo trata bien: `poll()` ignora el resultado vacío, limpia `pollingToken` en el `finally` y el `setInterval(poll,80)` sigue vivo. `awaitingFrame` permanece en `true` hasta recibir datos y entonces envía `uiFrame`. Por tanto el JS no se queda colgado por esto. Sí depende de `requestAnimationFrame`, que no se dispara si el controlador no está visible o compuesto. Eso es coherente con una ventana en blanco, pero es consecuencia, no causa.

**Arreglo recomendado (sin probar), conservando la reapertura rápida:**
1. Mantener la vista retenida, pero tratar el fallo de `put_ParentWindow` en el `componentPeerChanged` parcheado: si falla o el controlador no responde, llamar a `closeWebView()` y recrear el navegador.
2. Añadir el guardián de `uiFrame`: si 2–3 s después de mostrarse no ha llegado ningún cuadro, destruir y reconstruir el navegador una vez.
3. Limitar el reintento sin fin de `createWebView` (espera creciente y máximo de intentos) y comprobar el `HRESULT` del callback.
4. Reescribir `EditorReuseQA` para reproducir el orden de FL: `removeFromDesktop()` primero y borrar el editor después.
5. Alternativa si lo anterior no basta: un `StingBrowser` nuevo por editor, más un WebView2 oculto y vacío por proceso con el mismo `userDataFolder` para mantener caliente el proceso del navegador. Es la opción más robusta, pero cambia más código.

**Prueba rápida del usuario:** si FL queda en blanco, borra `%LOCALAPPDATA%\Radical Records\Kricker\WebView`. Si tras reiniciar FL funciona, la carpeta de datos estaba bloqueada o corrupta. Eso no demostraría la causa principal, pero sí el síntoma secundario.

## Bugs de audio y motor (comprobados ejecutando `Engine.h`)

| # | Gravedad | Hallazgo |
|---|---|---|
| B2 | Media | Cambiar `Mode` o `Quality` con una nota sonando llama a `prepare()` → `panic()`: corta todas las voces (`active()=0`) y borra las notas pulsadas. Automatizar esos parámetros silencia el sonido. |
| B3 | Media | Robar la voz 17 en modo poly (`*v=Voice{}`) produce un salto de 0,29 en la muestra, es decir un clic. Falta un fundido corto. |
| B4 | Baja | Con Attack = 0 el primer salto es de 0,31 (clic). Con Release = 0 el corte es instantáneo (`level=0`). Es coherente con un sonido seco, pero conviene un mínimo de 1–2 ms. |
| B5 | Baja | OSC "Noise" es una tabla de 2048 muestras leída a la frecuencia de la nota: es periódico y sigue la afinación. El ruido del Wasp es independiente de la nota. |
| B6 | Baja | Con 8 notas, Dual, Dist, Drive 36 dB y Volume 0 dB, 19038 de 48000 muestras llegan al recorte duro (`clamp(-1,1)`). Es un caso extremo, pero no hay limitador suave. |
| B7 | Baja | El filtro de salida del modo Clean (Butterworth a 0,47·fs) apenas atenúa cerca de Nyquist, por lo que el aliasing residual es mayor del que sugiere el nombre «Clean». |

## Otros hallazgos de código y empaquetado

| # | Gravedad | Hallazgo |
|---|---|---|
| B8 | Baja | `Parameters.h` usa `size_t` sin `#include <cstddef>`, y `Tests/Baseline_0_1_1/Engine.h` llama a `polyBlep` sin calificar. MSVC lo tolera; GCC y Clang no compilan. No afecta al VST3 de Windows. |
| B9 | Media | `processBlock` llama a `keyboard.processNextMidiBuffer(...)`. `MidiKeyboardState` usa un `CriticalSection`: si la interfaz está tocando una nota a la vez, el hilo de audio puede bloquearse. Mejor una cola sin bloqueo (lock-free). |
| B10 | Baja | `getTailLengthSeconds()` devuelve 10 s fijos. Algunos hosts alargan renders y congelaciones de pista 10 s innecesarios. |
| B11 | Baja | `setStateInformation` restaura también `editorScale` desde el preset. Cargar un preset de otra persona cambia el tamaño de ventana guardado. |
| B12 | Baja | Quedan nombres internos `Sting` (carpeta de preferencias `Sting.settings`, nombre del instalador `Sting.VST3.zip`, manifiesto `RadicalRecords.Sting.Setup`). Es intencionado para conservar compatibilidad, pero conviene documentarlo. |
| B13 | Info | El instalador exige administrador (`requireAdministrator`) y escribe en `Common Files\VST3`. Si FL tiene el VST3 abierto, `Directory.Move` falla y se muestra el mensaje de error de .NET en bruto, sin explicar que hay que cerrar FL. |
| B14 | Info | El `CMakeLists.txt` tiene una ruta de respaldo a `../RADICAL_RECORDS_ONE_KNOB_FILTER_v5_42_WORK/...` que no existe fuera de la máquina original. Con `ThirdParty` incluido no se usa. |
| B15 | Info | JUCE está modificado dentro de `ThirdParty` (comentario «Radical Kricker» en `componentPeerChanged`). Hay que mantener esa diferencia documentada al actualizar JUCE, y su licencia (AGPL/comercial) condiciona la distribución. |

## Qué no se ha podido verificar
- Cualquier comportamiento dentro de FL Studio 26.
- Los tiempos de apertura del README (74 ms de mediana) vienen de un test que, según B1, no reproduce el orden de cierre de FL.
- El instalador y el VST3 no se recompilaron; se publica el binario tal como llegó.
