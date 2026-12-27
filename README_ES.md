# RADICAL KRICKER 0.1.8

Sintetizador VST3 para Windows x64 de Radical Records, inspirado en la arquitectura y organización del Wasp clásico de Image-Line. Motor C++ con JUCE, interfaz HTML y Canvas 2D dentro de WebView2. Implementación independiente: **no se ha demostrado identidad sonora con Wasp**. No contiene sus binarios, gráficos ni presets originales.

## Instalar y usar en FL Studio

1. Cierra el DAW y ejecuta `Radical Kricker Setup.exe`. Instala el bundle completo en `C:\Program Files\Common Files\VST3\RADICAL KRICKER.vst3`. Conserva una copia de una instalación anterior si existe.
2. En FL Studio abre **Options → Manage plugins → Find installed plugins**. Añade RADICAL KRICKER como instrumento al Channel Rack y escribe notas en el Piano Roll.
3. Pulsa **INIT**: una sierra en OSC1, filtro LP abierto, mezcla en OSC1, OSC3 mudo, sin FM, ring, doble voz, distorsión ni LFO. Ataque de 3 ms y release de 120 ms evitan cortes bruscos. El filtro y el bloqueo de DC siguen en el recorrido; INIT no es un bypass del motor.
4. Si necesitas instalar a mano, copia toda la carpeta `VST3/RADICAL KRICKER.vst3`, incluidos `Contents`, recursos y DLL. No copies únicamente el archivo interno.

El `.exe` de `Standalone` abre el sintetizador fuera del DAW; configura tu salida de audio y entrada MIDI en su menú de opciones. El `.exe` de Setup es el instalador del VST3. El VST no se instala como un `.exe` dentro de FL Studio.

Requisitos: Windows x64, host VST3 x64 y **Microsoft Edge WebView2 Evergreen Runtime**. Descarga oficial: https://developer.microsoft.com/microsoft-edge/webview2/ . El instalador incluye las DLL de ejecución de Visual C++ necesarias para estos binarios. No descarga dependencias ni usa una cuenta o una API.

Formato orientado a FL Studio 26 y posteriores que mantengan soporte VST3 x64. La compatibilidad con versiones futuras no puede certificarse. Ver `QA/ESTADO.md` para distinguir pruebas automatizadas de pruebas pendientes dentro de FL Studio.

## Controles

- **OSC1 y OSC2**: sierra, pulso, seno y ruido periódico. CRS −36…+36 semitonos; FINE −100…+100 cents. OSC MIX es lineal: izquierda solo OSC1, derecha solo OSC2. El tercer botón es seno, no una tercera fuente de audio.
- **OSC3**: suboscilador una octava por debajo de OSC1, con sierra o pulso y AMT independiente. AMT empieza en cero. Sigue la afinación y las modulaciones de OSC1.
- **FM**: OSC1 modula linealmente la frecuencia de OSC2. Usa la mezcla hacia OSC2. **RING MOD** sustituye la mezcla de los dos primeros por su producto, antes de sumar OSC3. **DUAL VOICE** añade una segunda copia 7 cents por encima con una apertura estéreo moderada.
- **PW**: 0 = pulso al 50 %; 100 % = pulso al 2 %. Solo cambia ondas de pulso. LFO1 puede modularlo.
- **Filtro**: CUT 20 Hz…20 kHz, RES, ENV 0…8 octavas y seguimiento de teclado 1:1 alrededor de C4/MIDI60. Modos LP 12 dB, LP+NOTCH, LP FAT 24 dB, DBL NOTCH, BP 24 dB y HP 24 dB. La respuesta dibujada es una guía, no un analizador medido.
- **LFO1**: sierra, cuadrada, seno o sample-and-hold; un destino entre OSC1+2, filtro y PW. **LFO2**: OSC1, mezcla o amplitud. Cantidad y velocidad independientes; RESET reinicia la fase al pulsar una nota; SYNC usa la división seleccionada y el tempo del host. En Standalone, el tempo base es 140 BPM.
- **AMP/FILTER ADSR**: envolventes independientes. LINK une la edición desde la interfaz, no las señales de control ni las automatizaciones del host. El ataque, decay y release se expresan en segundos; sustain en porcentaje.
- **DIST**: distorsión global tras el VCA; DRV de 0 a 36 dB y TONE de oscuro a brillante. Afecta al bus de voces, de forma que los acordes también producen intermodulación.
- **POLY/MONO**: 16 voces o mono con prioridad de última nota y retorno a las notas mantenidas. GLIDE funciona en mono. VEL controla cuánto afecta la velocidad al volumen. MASTER va de −48 a 0 dB. Protección de salida a escala completa; bajar MASTER evita recorte en acordes muy intensos.
- **Classic Digital**: osciladores con discontinuidades y aliasing intencional, buscando un carácter digital antiguo; **Clean 2x**: PolyBLEP y motor a doble frecuencia. Utiliza un filtro IIR para reducir la frecuencia de muestreo sin el búfer FIR anterior. Tanto Classic como Clean declaran 0 muestras de latencia.
- **MIDI**: notas, velocidad, pitch bend ±2 semitonos, CC1 añade profundidad al LFO1, CC64 sustain, CC120 all sound off y CC123 all notes off. PANIC silencia las notas. El teclado de pantalla sirve para preescucha.

Arrastra verticalmente los potenciómetros; Shift reduce la sensibilidad. Rueda y flechas permiten ajustes. Doble clic restaura el valor inicial de ese control; clic derecho permite escribir un número en sus unidades. Los 50 parámetros están expuestos para automatización en el host; los 49 originales conservan sus identificadores y rangos.

**Portamento 0.1.2:** selecciona **Mono**, ajusta GLIDE a unos **120 ms** y activa **LEGATO** para deslizar notas normales que se solapen en el Piano Roll. Con LEGATO apagado hay portamento también entre notas separadas, con retrigger del ataque. GLIDE a cero mantiene el cambio inmediato de afinación. Ver `Docs/PORTAMENTO_0_1_2_ES.md` y el MIDI de ejemplo incluido. Las notas especiales Slide de FL Studio son para sus instrumentos nativos; STING utiliza su portamento interno.

**SIZE** cambia la ventana a 70/80/90/100/125/150 %, limitado por el espacio disponible en pantalla; FIT adapta la vista. La vista inicial es 80 % (944 × 656 px de contenido). Se recuerda el tamaño elegido por el usuario y se conserva en el estado del proyecto. También puedes arrastrar la esquina de la ventana. Los LEDs MIDI/AUDIO y los dos medidores de salida reciben actividad y picos reales del motor.

Catorce posiciones de fábrica: INIT, Radical Stab, Old School Hoover, Metal FM, Sub Pressure, Ring Alarm, Afterhours Pad, Pulse Movement y **Newstyle 1 a 6**. Los ocho primeros son sonidos propios. Newstyle 4, 5 y 6 son presets propios de Radical Records guardados con el plugin (`Presets/Radical`). Los tres Newstyle son adaptaciones de los archivos `.fst` proporcionados por el usuario; consultar `Presets/LEEME_NEWSTYLE.md` y el informe de conversión para distinguir los valores leídos de las curvas DSP aproximadas. LOAD/SAVE usa `.stingpreset`; el proyecto del DAW conserva todos los parámetros. `USER · MODIFIED` identifica una edición del sonido.

## Compilar

Incluye el código y una copia de las dependencias en `Project/ThirdParty`. Necesita Visual Studio 2022 o posterior con el componente Desktop development with C++, Windows SDK y CMake/Ninja. `Tools/build-windows.bat` reconoce la ruta local de VS 2026; en otras instalaciones ejecuta los comandos siguientes desde una consola x64 de Visual Studio:

```bat
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --target Sting_VST3 Sting_Standalone StingDSPQA StingPluginQA StingVST3QA StingCompatibilityQA --parallel 4
ctest --test-dir build --output-on-failure
powershell -ExecutionPolicy Bypass -File Tools/build-installer.ps1
```

`node Tools/generate-schema.cjs` sincroniza los metadatos de interfaz tras editar `Parameters.h`. El esquema generado ya está incluido. Las pruebas web opcionales necesitan Node, Playwright y Edge: `node Tools/ui-qa.cjs`. No son dependencias del plugin.

## Referencias y licencias

Consultar `Docs/ARQUITECTURA_WASP.md` y `Docs/FUENTES_Y_LICENCIAS.md`. Código original del proyecto bajo AGPL-3.0-or-later, coherente con la opción de licencia abierta de la copia de JUCE incluida. Las dependencias mantienen sus propios avisos. Para distribuir una variante cerrada hay que revisar las licencias y disponer de las licencias comerciales aplicables.

Wasp y FL Studio son nombres de Image-Line. Este proyecto no está afiliado ni aprobado por Image-Line.


## Cambio de nombre 0.1.6

El instrumento se presenta como RADICAL KRICKER, tanto en el ejecutable como en el host y los dos logotipos de la interfaz. Se conservan los identificadores VST3, los parámetros, el estado interno, los ajustes de tamaño y el formato .stingpreset. El bundle ahora se llama RADICAL KRICKER.vst3. La versión anterior con nombre Sting se respalda durante la instalación. Después hay que reescanear los plugins en FL Studio; las etiquetas de canales y favoritos antiguos pueden necesitar un cambio manual. El sonido y el portamento son los de 0.1.2.


Para actualizar el nombre en FL Studio, consultar NOMBRE_EN_FL_STUDIO.md: instalar, activar Verify plugins y Rescan previously verified plugins, y ejecutar Find installed plugins. Los identificadores se conservan; el cambio de ruta puede requerir relocalizar el instrumento en proyectos antiguos.

## Motor optimizado global (0.1.6)

Las mejoras están siempre activas. No hay un modo DIRECT ni controles adicionales: se mantienen los 50 parámetros del plugin original 0.1.4. Las optimizaciones se aplican también al cargar proyectos y presets antiguos. El parámetro Response que se introdujo en 0.1.5 se descarta al cargar un estado de esa versión.

Classic y Clean 2x declaran 0 muestras de retardo de compensación. Las notas MIDI se procesan desde la muestra de su evento. Se elimina el antiguo búfer de 16 muestras (0.33 ms a 48 kHz), no se limita a cambiar la cifra declarada al host.

CUT conserva su rango 20 Hz–20 kHz y todos los valores de presets y automatización. El suavizado es de 0.75 ms frente a 4 ms antes; el recorrido del knob es logarítmico para repartir mejor las frecuencias audibles. Las ondas, envolventes, tiempos de release y ataque, FM, glide y destinos de modulación se conservan. Se reutilizan afinaciones, coeficientes y ganancias cuando sus entradas no cambian. La interfaz evita redibujar controles estáticos en cada snapshot; el esquema de parámetros se construye una vez por instancia y se reutiliza.

Classic conserva las ondas anteriores al compensar el desplazamiento de 16 muestras. Clean 2x conserva PolyBLEP y sobremuestreo; utiliza un filtro IIR Butterworth de cuatro polos en lugar del FIR anterior. Clean puede presentar una diferencia de fase y agudos por este cambio. No se afirma identidad exacta de Clean con la versión anterior.

Instalar con FL cerrado y volver a escanear el plugin. No hay que activar ninguna opción para recibir las mejoras. Los parámetros guardados en proyectos antiguos se conservan, pero se aplica la nueva respuesta del cutoff y el motor de baja latencia. Para recuperar exactamente la implementación anterior, conservar la copia de seguridad que hace el instalador.

Cero muestras de latencia declarada no significa cero retardo físico ni fase plana en todos los filtros. La tarjeta, los búferes y otros efectos del proyecto siguen añadiendo su propio retardo. Para tocar, probar el controlador ASIO de la interfaz y 128 muestras de búfer; 64 si es estable. Aumentar el búfer si se oyen chasquidos. Referencia: https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/envsettings_audio.htm

No se ha medido equivalencia con Serum o con el Wasp original ni se usa su código. La percepción de respuesta depende también del ataque de cada preset y del sistema de audio.

## Reapertura rápida (0.1.7)

Al cerrar el editor se conserva su página y su navegador dentro de la instancia del plugin, ocultos y sin sondeo periódico de parámetros. Al volver a abrir se conectan a la ventana nueva sin reconstruir el DOM, los controles Canvas ni WebView2. Se cancela cualquier consulta antigua pendiente para que una respuesta perdida al cerrar no obligue a esperar al timeout de cinco segundos. Al mostrar la ventana se pide inmediatamente el estado actual al motor.

La caché es independiente por instancia y se libera al eliminar el plugin. Es deliberada: se mantiene memoria de la interfaz para acelerar la reapertura. No se crean navegadores para instancias cuya interfaz nunca se ha abierto. Se conserva el tamaño elegido, con el posible redondeo de uno o dos píxeles que hace Windows con DPI fraccional.

En la prueba nativa de diez ciclos: primera apertura hasta confirmación de cuadro JavaScript 1737.10 ms; reapertura de la ventana 33.44 ms de mediana; estado y cuadro confirmados 74.37 ms de mediana (máximo 285.55 ms). Son tiempos de esa máquina y de un host de pruebas que recrea ventanas nativas, no una garantía de latencia visual en cualquier equipo ni una medición manual de FL Studio. La primera apertura aún debe iniciar WebView2; las aperturas siguientes evitan ese trabajo mientras la instancia siga cargada. No debe confundirse el tiempo de apertura visual con las 0 muestras de latencia de audio.

El audio no cambia respecto a 0.1.6: Engine.h, Parameters.h y FactoryPresets.h se conservan. Se mantienen los 50 controles, el aspecto y los presets. No hay un modo nuevo que activar. Al instalar, cerrar FL Studio y volver a escanear el instrumento.

Se usa un perfil local de WebView2 en `%LOCALAPPDATA%/Radical Records/Kricker/WebView`. Las preferencias de tamaño conservan su ubicación histórica para recuperar la elección anterior. Las pruebas gráficas usan su propio perfil dentro de QA y no modifican las preferencias del usuario.

Se incluye una copia privada de JUCE con un ajuste para que el controlador WebView2 siga el cambio de ventana padre y mantenga su HWND. Los fuentes usados por los demás plugins de Radical Records no se han modificado. Detalles y fuentes oficiales en Docs/INTERFAZ_0_1_7_ES.md.

## 0.1.8 — ventana en blanco al reabrir en FL Studio
- En el VST3 de Windows, JUCE destruye la ventana del editor antes de borrar el editor. El WebView2 guardado en caché podía volver «muerto» y quedarse en blanco.
- Nuevo vigilante: si una interfaz visible no pinta ningún cuadro en 3 s (15 s en la primera apertura), se reconstruye la página (máximo 3 intentos). La reapertura rápida se conserva cuando el WebView2 sigue sano.
- Corregido un bucle de reintentos sin fin en `createWebView` cuando fallaba la creación, y se reafirma la visibilidad tras reenlazar la ventana.
- `Parameters.h` incluye `<cstddef>` para compilar con GCC/Clang.
- La prueba `EditorReuse` ahora cierra en el orden de FL (ventana nativa primero). El motor de audio no cambia.
- Sin verificar en FL Studio 26 en el momento de escribir esto.
