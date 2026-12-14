# Fuentes revisadas

- Image-Line, Wasp clásico: https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/plugins/Wasp.htm — referencia de funciones y conexiones. No se ha copiado código ni arte de Image-Line.
- Image-Line, Wasp XT: https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/plugins/Wasp%20XT.htm — contraste de modos de filtro y diferencias entre versiones.
- Image-Line, estándares soportados: https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/plugins_supported.htm — elección de VST3 para FL Studio Windows x64.
- JUCE WebView: https://juce.com/blog/juce-8-feature-overview-webview-uis/ y documentación local del JUCE incluido. Se utiliza ResourceProvider con recursos embebidos y funciones nativas. La copia local es JUCE 9, no se presupone que sea JUCE 8.
- https://github.com/wasp-lang/wasp — framework web; revisado y descartado para DSP.
- https://github.com/martinfinke/PolyBLEP — se adapta únicamente la función correctora `blep()` en `Source/PolyBlep.h`. Archivo modificado, atribución y aviso WDL/IPlug conservados íntegramente en él. El aviso procede de la cabecera de `PolyBLEP.cpp`; **no se presume licencia MIT** por el nombre del repositorio.
- https://github.com/surge-synthesizer/sst-filters — biblioteca GPL-3.0 de filtros revisada como referencia; no se ha incorporado código suyo.
- https://github.com/TheWaveWarden/odin2 — sintetizador abierto revisado como referencia; no se ha incorporado código suyo.

## Dependencias de distribución

Código original de STING: AGPL-3.0-or-later, ver LICENSE.txt y AGPL-3.0.txt. Se reutiliza y adapta la infraestructura de compilación, integración WebView y empaquetado de los proyectos anteriores de Radical Records del mismo espacio de trabajo.

JUCE se incluye con sus avisos y licencia; esta entrega usa su opción AGPL. WebView2 SDK/Loader se distribuye con LICENSE.txt y NOTICE.txt originales. El runtime Evergreen de Microsoft es una dependencia del sistema que no está incluida en el ZIP. Las DLL del runtime de Visual C++ se copian desde los redistribuibles del entorno de compilación.

El nombre Wasp se usa para identificar la referencia técnica. No representa afiliación con Image-Line. Los gráficos de la interfaz se han dibujado de nuevo con CSS y Canvas, siguiendo la organización solicitada por el usuario.
