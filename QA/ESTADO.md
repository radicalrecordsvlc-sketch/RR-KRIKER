# RADICAL KRICKER 0.1.7 — reapertura e interfaz

Entrega Windows x64, 14 de diciembre de 2026. Cinco suites CTest aprobadas: DSP, Plugin, VST3Wrapper, AudioCompatibility y EditorReuse. Ver final-ctest.log y final-tests.log.

- Audio: 0 muestras / 0.00 ms de latencia declarada en Classic y Clean, verificado por un host VST3 en 40 combinaciones de frecuencia y búfer. El motor y los parámetros son idénticos a 0.1.6 por SHA256.
- Interfaz retenida por instancia: diez destrucciones y recreaciones del editor conservan un único DOM y su token de sesión, con el HWND enlazado al nuevo padre.
- Tamaño elegido conservado dentro de dos píxeles de redondeo DPI. Estado actual del cutoff confirmado desde JavaScript en el cuadro de reapertura.
- Actualización periódica detenida al ocultar o destruir el editor. Segunda instancia con página y callbacks independientes. Eliminación del procesador desde un hilo secundario destruye WebView2 en el hilo GUI propietario.
- Medición final local: primera apertura hasta confirmación de cuadro 1737.10 ms; construcción/reasociación al reabrir 33.44 ms de mediana; estado/cuadro confirmado 74.37 ms de mediana, máximo 285.55 ms. No son tiempos de audio ni garantía para todos los equipos.
- Pruebas web: recuperación al cerrar con una consulta sin respuesta, ausencia de sondeo oculta, rechazo de respuestas antiguas y cierre de gestos al ocultar durante un arrastre. Interfaz sin errores JS en tres tamaños.
- Dependencias explícitas de BinaryData.h y del backend nativo añadido a CMake para que no se distribuyan recursos web truncados después de editar los assets.
- Instalador probado en carpetas temporales: actualización, hashes de VST3/DLL y recuperación ante fallo. Identidades VST3 y nombre RADICAL KRICKER conservados.

No se ha instalado en producción ni modificado FL Studio. La prueba gráfica nativa se ejecutó como proceso local fuera del sandbox, con perfil QA separado: el sandbox impedía la comunicación gráfica de WebView2. Se ha simulado la destrucción real de ventanas del host; no se ha medido manualmente dentro de FL. La primera apertura sigue inicializando WebView2. La caché conserva memoria hasta eliminar la instancia y pausa su actualización al ocultarse.

Se conserva la estética, los 50 parámetros, los presets y el motor de 0.1.6, sin modos nuevos. Cerrar FL antes de instalar. El búfer de audio del controlador y de FL no se modifica.

Detalles y fuentes oficiales en Docs/INTERFAZ_0_1_7_ES.md.
