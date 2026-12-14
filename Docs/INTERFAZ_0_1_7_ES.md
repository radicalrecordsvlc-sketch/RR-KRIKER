# Interfaz retenida y reapertura de KRICKER 0.1.7

Decisión: conservar JUCE C++, HTML y Canvas 2D. La espera identificada se produce al reconstruir el editor y su navegador, por lo que cambiar los gráficos a WebGL, Vulkan u otro motor no elimina por sí solo esa inicialización. No se reescribe la interfaz nativa ni se cambia su apariencia en esta entrega.

La instancia del procesador conserva una única superficie con navegador. Un editor JUCE ligero la presenta. Al destruir el editor, la superficie se mueve a una ventana nativa oculta cuya vida coincide con la instancia; al reabrir se vuelve a enlazar con el editor nuevo. No se comparte la página entre plugins. Al borrar la instancia, la destrucción de WebView2 se realiza en su hilo GUI, incluso si el host elimina el procesador desde otro hilo.

`withKeepPageLoadedWhenBrowserIsHidden` conserva una página mientras existe el componente, pero por sí sola no evita que el host destruya el editor. La copia privada de JUCE añade `put_ParentWindow` cuando el HWND padre cambia, antes de asociar el HWND de accesibilidad y al cambiar de peer. Se evita repetir la reasociación si el padre sigue siendo el mismo. La ventana oculta es una ventana real, no HWND_MESSAGE: Microsoft no permite hacer visible posteriormente un WebView creado como HWND_MESSAGE.

La página pausa sus intervalos al ocultarse y reanuda con un snapshot inmediato. Se cancelan las promesas pendientes y se invalidan consultas antiguas para impedir que el timeout de cinco segundos bloquee la reapertura o que llegue un estado obsoleto. Se mantienen la actualización de medidores y el refresco de automatización al mostrarse. Los archivos de preferencias solo se guardan cuando cambia el tamaño.

Se evita `areOptionsSupported` repetido: el runtime se comprueba por la API de versión del loader y el navegador se construye una vez por instancia. El perfil se aloja en LocalAppData. El audio sigue utilizando el motor 0.1.6, sin nuevas rutas, parámetros o cambios de sonido.

## Comprobaciones

- Cinco suites CTest: DSP, Plugin, VST3Wrapper, AudioCompatibility y EditorReuse.
- EditorReuse crea WebView2 real, conserva un mismo token de DOM durante diez destrucciones y recreaciones de ventanas, valida el parentesco HWND y el estado actualizado en el siguiente cuadro JavaScript.
- Comprueba tamaño conservado con tolerancia de dos píxeles por DPI, pausa de sondeo tanto al ocultar como al cerrar, aislamiento de instancias y destrucción del procesador desde un hilo secundario.
- Una prueba web simula una consulta que nunca responde, oculta la ventana y comprueba la recuperación inmediata al mostrarla, ausencia de consultas mientras está oculta y rechazo de respuestas antiguas.
- Las pruebas de interfaz mantienen capturas normal, compacta y pequeña. Las pruebas gráficas nativas requieren escritorio y permisos de IPC de WebView2: el sandbox de la herramienta bloqueó esa inicialización; se ejecutaron correctamente como proceso local fuera del sandbox, con perfil QA separado. No se alteró FL Studio ni se instaló en producción.

Medición final local: 1737.10 ms de primera apertura hasta cuadro confirmado; 33.44 ms de mediana para construir/reasociar la ventana al reabrir; 74.37 ms de mediana hasta estado/cuadro confirmado, máximo 285.55 ms. El navegador permaneció cargado una vez. Estos tiempos incluyen la programación del host y del renderizador, no son una medida del instante físico de iluminación de los píxeles ni una promesa para todas las máquinas.

## Referencias oficiales

- Rendimiento y reutilización de WebView2: https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance
- Cambio de ventana padre: https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2controller
- Creación del controlador y limitación de HWND_MESSAGE: https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2environment
- Visibilidad y uso de recursos: https://learn.microsoft.com/en-us/dotnet/api/microsoft.web.webview2.core.corewebview2controller.isvisible
- Opciones de JUCE: https://docs.juce.com/master/classjuce_1_1WebBrowserComponent_1_1Options.html
