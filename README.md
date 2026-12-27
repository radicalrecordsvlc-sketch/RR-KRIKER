# RADICAL KRICKER

Sintetizador **VST3 para Windows x64 y macOS (Apple Silicon e Intel)** de Radical Records, pensado para sonidos *newstyle* (stabs, bajos, leads de pulso, timbres metálicos con FM y ring mod). Se inspira en la **arquitectura y la organización del Wasp clásico**, con una interfaz propia, moderna y compacta. Motor en C++ con JUCE; interfaz HTML + Canvas 2D dentro de WebView2.

> **Honestidad técnica.** Es una implementación independiente. **No se ha demostrado identidad sonora con el Wasp original**: no hay comparación A/B medida. No contiene binarios, gráficos ni presets de Image-Line. Wasp y FL Studio son nombres de Image-Line; este proyecto no está afiliado ni aprobado por ellos.

Versión actual del código: **0.1.19** (en la raíz del repositorio). Los binarios de la entrega original 0.1.7 se conservan en `Entrega_0.1.7/`.

## Capturas

| Interfaz inicial (INIT) | Tamaño compacto | Tamaño pequeño |
|---|---|---|
| ![INIT](QA/Interface_INIT.png) | ![COMPACT](QA/Interface_COMPACT.png) | ![SMALL](QA/Interface_SMALL.png) |

## Manual de usuario

Manual formal en PDF (estilo AutoPrevias), en español e inglés: [`docs/manual/RADICAL-KRICKER-Manual-ES.pdf`](docs/manual/RADICAL-KRICKER-Manual-ES.pdf) y [`docs/manual/RADICAL-KRICKER-Manual-EN.pdf`](docs/manual/RADICAL-KRICKER-Manual-EN.pdf). Se regeneran con `node Tools/build-manual.cjs` (usa la versión de `CMakeLists.txt` y la captura de `QA/`). El plugin tiene selector **ES / EN** en la barra superior (`Web/i18n.js`, prueba: `node Tools/i18n-qa.cjs`).

## Contenido

1. [Estado del proyecto](#estado-del-proyecto)
2. [Características](#características)
3. [Instalar y usar en FL Studio](#instalar-y-usar-en-fl-studio)
4. [Controles y recorrido de señal](#controles-y-recorrido-de-señal)
5. [Lista completa de parámetros](#lista-completa-de-parámetros)
6. [Presets](#presets)
7. [MIDI, mono, legato y portamento](#midi-mono-legato-y-portamento)
8. [Compilar](#compilar)
9. [Integración continua (GitHub Actions)](#integración-continua-github-actions)
10. [Pruebas](#pruebas)
11. [Estructura del repositorio](#estructura-del-repositorio)
12. [Historial de versiones](#historial-de-versiones)
13. [Problemas conocidos y análisis de bugs](#problemas-conocidos-y-análisis-de-bugs)
14. [Licencia y créditos](#licencia-y-créditos)
15. [Instaladores y descargas](#instaladores-y-descargas)
16. [Licencias de uso (Payhip + Cloudflare)](#licencias-de-uso-payhip--cloudflare)
17. [Actualizaciones automáticas](#actualizaciones-automáticas)
18. [Seguridad y límites](#seguridad-y-límites)
19. [Publicar una versión nueva](#publicar-una-versión-nueva)

## Estado del proyecto

| Área | Estado |
|---|---|
| Motor de audio (16 voces, 2 osciladores + sub, filtro, 2 LFO, 2 ADSR, distorsión) | Hecho. 47/47 pruebas de DSP pasan |
| Latencia añadida por el plugin | 0 muestras declaradas (Classic y Clean). El búfer de FL y de la tarjeta de sonido siguen aportando el suyo |
| Presets Newstyle 4–6 | Presets propios de Radical Records (`Presets/Radical`), guardados con el plugin |
| Presets Newstyle 1–3 | Adaptaciones de `.fst` del usuario; **no** son reproducciones certificadas del DSP original |
| Ventana en blanco al reabrir en FL (0.1.8) | Arreglo con vigilante de reconstrucción, **sin verificar en FL Studio 26** |
| Instaladores Windows x64 y macOS (.pkg), con versión «última» que se descarga sola | Compilan en GitHub Actions. No probados a mano en un Mac real |
| Licencias (Payhip + Worker de Cloudflare), respuestas firmadas Ed25519 | Worker en producción y probado con una clave real; falta la prueba con el plugin instalado |
| Autoupdate dentro del plugin (manifiesto firmado) | Implementado; pendiente de probar con una segunda versión publicada |
| Prueba manual en FL Studio 26 | Pendiente |

## Características

- **Polifonía de 16 voces** o modo **mono** con prioridad de última nota, retorno a notas mantenidas, **portamento (GLIDE)** y **LEGATO**.
- **OSC1 y OSC2**: sierra, pulso, seno y ruido; afinación gruesa −36…+36 st y fina ±100 cents; mezcla lineal. **OSC3** (suboscilador, sierra o pulso) con volumen inicial a cero.
- **FM** (OSC1 → OSC2), **RING MOD**, **DUAL VOICE** (segunda copia desafinada con apertura estéreo) y **PW** (ancho de pulso).
- **Filtro** de seis modos: LP 12 dB, LP+NOTCH, LP FAT 24 dB, DBL NOTCH, BP 24 dB, HP 24 dB; CUT, RES, ENV (0…8 octavas) y seguimiento de teclado.
- **Dos LFO** (sierra, cuadrada, seno, sample-and-hold) con SYNC al tempo, RESET de fase, y destinos: LFO1 → OSC1+2 / FILTER / PW; LFO2 → OSC1 / OSC MIX / AMP.
- **Dos ADSR** independientes (amplitud y filtro) con **LINK**.
- **Distorsión** global (tanh) con DRIVE 0…36 dB y TONE.
- Motores **Classic Digital** (aliasing intencional) y **Clean 2x** (PolyBLEP + sobremuestreo).
- Interfaz moderna: LEDs MIDI/AUDIO, medidores estéreo de salida, selector **SIZE** (70–150 % o FIT) con memoria del tamaño, teclado de preescucha, LOAD/SAVE de presets `.stingpreset`.
- 50 parámetros automatizables.
- Reapertura rápida del editor (la página se conserva) con vigilante contra ventana en blanco.

## Instalar y usar en FL Studio

Requisitos: Windows x64, host VST3 x64 y **Microsoft Edge WebView2 Evergreen Runtime** (https://developer.microsoft.com/microsoft-edge/webview2/).

1. Cierra FL Studio y ejecuta `Radical Kricker Setup.exe` (pide administrador). Instala `RADICAL KRICKER.vst3` en `C:\Program Files\Common Files\VST3`. Si existía una versión anterior (incluida la antigua «RADICAL STING»), la guarda como copia de seguridad fuera de la carpeta de escaneo.
2. En FL Studio: **Options → Manage plugins**, activa **Verify plugins** y **Rescan previously verified plugins**, y pulsa **Find installed plugins**.
3. Añade RADICAL KRICKER como instrumento en el Channel Rack. Pulsa **INIT** para empezar de una sierra limpia.
4. Si un canal de un proyecto antiguo sigue llamándose «Sting», renómbralo con **Rename / color**: esa etiqueta la guarda el proyecto.
5. Instalación manual: copia **toda** la carpeta `RADICAL KRICKER.vst3` (con `Contents` y sus DLL), no solo el archivo interno.

El `.exe` de `Standalone` abre el sintetizador fuera del DAW. Los identificadores VST3 internos conservan el nombre histórico «Sting» para no romper proyectos existentes.

**Latencia:** el plugin no añade latencia. Para tocar, usa el controlador ASIO de tu interfaz con 128 muestras (64 si es estable).

## Controles y recorrido de señal

```
OSC1 ──FM──► OSC2          OSC1 ─┐
   │                              ├─ mezcla (MIX) o RING ─┐
   └────────────────────── OSC2 ─┘                        ├─► FILTRO ─► VCA (ADSR amp) ─► DIST ─► MASTER ─► salida
                                          OSC3 (sub) ──────┘      ▲
                                                  ADSR filtro / LFO1 / KB TRACK modulan CUT
```

- **OSC MIX** es lineal: izquierda solo OSC1, derecha solo OSC2. **RING MOD** sustituye la mezcla de los dos primeros por su producto, antes de sumar OSC3. **FM** modula linealmente la frecuencia de OSC2; usa la mezcla hacia OSC2 para oírla.
- **PW**: 0 = pulso al 50 %; 100 % = pulso al 2 %. Solo afecta a ondas de pulso; LFO1 puede modularlo.
- **Filtro**: CUT 20 Hz…20 kHz con recorrido logarítmico y suavizado de 0,75 ms; seguimiento 1:1 alrededor de C4 (MIDI 60). La curva dibujada es una guía, no un analizador medido.
- **LFO**: RESET reinicia la fase al pulsar una nota; SYNC usa la división elegida (4/1 … 1/32, con puntillo y tresillo) y el tempo del host. En Standalone el tempo base es 140 BPM. CC1 (rueda de modulación) suma profundidad a LFO1.
- **DIST** actúa sobre el bus de voces, de modo que los acordes producen intermodulación. **MASTER** −48…0 dB; el motor recorta a escala completa como protección: baja MASTER si saturan acordes muy intensos.
- **Interfaz**: arrastra los potenciómetros verticalmente (Shift = fino); rueda y flechas ajustan; doble clic restaura el valor inicial; clic derecho permite escribir el número. **PANIC** silencia todas las notas.

## Lista completa de parámetros

Los 50 parámetros se exponen al host para automatización. Los 49 originales conservan identificadores, rangos y mapeos normalizados desde la versión 0.1.1 (lo comprueba `CompatibilityQA`); `legato` se añadió después.

| ID | Nombre | Rango | Defecto | Opciones / unidad |
|---|---|---|---|---|
| `cut` | Filter Cutoff | 20 … 20000 | 20000 | Hz |
| `res` | Filter Resonance | 0 … 1 | 0 |  |
| `env` | Filter Envelope Amount | 0 … 8 | 0 | oct |
| `track` | Keyboard Track | 0 … 1 | 0 | Off / On |
| `filter` | Filter Type | 0 … 5 | 0 | LP / LP+NOTCH / LP FAT / DBL NOTCH / BP / HP |
| `coarse1` | OSC1 Coarse | -36 … 36 | 0 | st |
| `fine1` | OSC1 Fine | -100 … 100 | 0 | ct |
| `wave1` | OSC1 Wave | 0 … 3 | 0 | Saw / Pulse / Sine / Noise |
| `coarse2` | OSC2 Coarse | -36 … 36 | 0 | st |
| `fine2` | OSC2 Fine | -100 … 100 | 0 | ct |
| `wave2` | OSC2 Wave | 0 … 3 | 0 | Saw / Pulse / Sine / Noise |
| `mix` | OSC1 / OSC2 Mix | 0 … 1 | 0 |  |
| `sub` | OSC3 Amount | 0 … 1 | 0 |  |
| `subWave` | OSC3 Wave | 0 … 1 | 0 | Saw / Pulse |
| `pw` | Pulse Width | 0 … 1 | 0 |  |
| `fm` | OSC1 to OSC2 FM | 0 … 1 | 0 |  |
| `ring` | Ring Modulation | 0 … 1 | 0 | Off / On |
| `dual` | Dual Voice | 0 … 1 | 0 | Off / On |
| `l1Wave` | LFO1 Wave | 0 … 3 | 2 | Saw / Square / Sine / Noise |
| `l1Dest` | LFO1 Destination | 0 … 2 | 1 | OSC 1+2 / FILTER / PW |
| `l1Sync` | LFO1 Sync | 0 … 1 | 0 | Off / On |
| `l1Reset` | LFO1 Reset | 0 … 1 | 1 | Off / On |
| `l1Amt` | LFO1 Amount | 0 … 1 | 0 |  |
| `l1Rate` | LFO1 Speed | .02 … 40 | 4 | Hz |
| `l1Div` | LFO1 Division | 0 … 11 | 5 | 4/1 / 2/1 / 1/1 / 1/2 / 1/4. / 1/4 / 1/8. / 1/8 / 1/8T / 1/16 / 1/16T / 1/32 |
| `l2Wave` | LFO2 Wave | 0 … 3 | 2 | Saw / Square / Sine / Noise |
| `l2Dest` | LFO2 Destination | 0 … 2 | 2 | OSC 1 / OSC MIX / AMP |
| `l2Sync` | LFO2 Sync | 0 … 1 | 0 | Off / On |
| `l2Reset` | LFO2 Reset | 0 … 1 | 1 | Off / On |
| `l2Amt` | LFO2 Amount | 0 … 1 | 0 |  |
| `l2Rate` | LFO2 Speed | .02 … 40 | 4 | Hz |
| `l2Div` | LFO2 Division | 0 … 11 | 5 | 4/1 / 2/1 / 1/1 / 1/2 / 1/4. / 1/4 / 1/8. / 1/8 / 1/8T / 1/16 / 1/16T / 1/32 |
| `attack` | Amplitude Attack | 0 … 10 | .003 | s |
| `decay` | Amplitude Decay | .0001 … 10 | .2 | s |
| `sustain` | Amplitude Sustain | 0 … 1 | 1 |  |
| `release` | Amplitude Release | 0 … 10 | .12 | s |
| `fAttack` | Filter Attack | 0 … 10 | .003 | s |
| `fDecay` | Filter Decay | .0001 … 10 | .2 | s |
| `fSustain` | Filter Sustain | 0 … 1 | 1 |  |
| `fRelease` | Filter Release | 0 … 10 | .12 | s |
| `link` | Link Envelopes | 0 … 1 | 0 | Off / On |
| `dist` | Distortion | 0 … 1 | 0 | Off / On |
| `drive` | Distortion Drive | 0 … 36 | 6 | dB |
| `tone` | Distortion Tone | 0 … 1 | .5 |  |
| `volume` | Master Volume | -48 … 0 | -12 | dB |
| `mode` | Voice Mode | 0 … 1 | 0 | Poly 16 / Mono |
| `glide` | Mono Glide | 0 … .5 | 0 | s |
| `velocity` | Velocity Sensitivity | 0 … 1 | 0 |  |
| `quality` | Oscillator Engine | 0 … 1 | 0 | Classic Digital / Clean 2x |
| `legato` | Mono Legato | 0 … 1 | 0 | Off / On |

## Presets

Catorce posiciones de fábrica: **00 INIT** (una sierra en OSC1, filtro abierto, OSC3 mudo, sin FM/ring/dual/distorsión/LFO; ataque 3 ms, release 120 ms), 01 Radical Stab, 02 Old School Hoover, 03 Metal FM, 04 Sub Pressure, 05 Ring Alarm, 06 Afterhours Pad, 07 Pulse Movement y **08–13 Newstyle 1 a 6**.

- Los ocho primeros son sonidos propios. Los tres Newstyle son adaptaciones de los archivos `kaza wasp.fst`, `kaza y vilra wasp.fst` y `tremendo wasp.fst` aportados por el usuario. `Presets/NEWSTYLE_CONVERSION.json` conserva cada valor bruto, su destino y la traducción aplicada; `Presets/LEEME_NEWSTYLE.md` explica el alcance real (los mapeos de frecuencia, tiempo, FM y distorsión son explícitos pero **no medidos** contra el Wasp).
- Newstyle 4, 5 y 6 (posiciones 11–13) son presets propios de Radical Records guardados con el plugin; están en `Presets/Radical` y `node Tools/import-stingpresets.cjs` los vuelca a `FactoryPresets.h`.
- Los seis Newstyle también están como `.stingpreset` independientes para cargarlos con **LOAD**.
- `.stingpreset` es el estado completo del plugin (XML binario de JUCE). **LOAD no abre `.fst`**; para convertir más presets del Wasp clásico existe `Tools/convert-wasp-presets.cjs` (los de Wasp XT requieren revisar sus funciones adicionales).
- `USER · MODIFIED` indica que has editado el sonido.

## MIDI, mono, legato y portamento

- Notas, velocidad, pitch bend ±2 semitonos, CC1 (LFO1), CC64 (sustain), CC120 (all sound off), CC123 (all notes off).
- **Mono + GLIDE ~120 ms + LEGATO**: desliza notas normales que se solapan en el Piano Roll de FL. Con LEGATO apagado hay portamento también entre notas separadas, con retrigger del ataque. GLIDE a cero = cambio de afinación inmediato.
- Las notas **Slide** nativas de FL Studio son para sus instrumentos; este plugin usa su portamento interno.
- Hay un MIDI de ejemplo en `Examples/` y la guía en `Docs/PORTAMENTO_0_1_2_ES.md`.

## Compilar

Todo el código y las dependencias están en la raíz del repositorio (JUCE y WebView2 incluidos en `ThirdParty`). Necesitas Visual Studio 2022 o posterior (Desktop development with C++), Windows SDK y CMake/Ninja. Desde una consola x64 de Visual Studio, en la raíz del repositorio:

```bat
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --target Sting_VST3 Sting_Standalone StingDSPQA StingPluginQA StingVST3QA StingCompatibilityQA --parallel 4
ctest --test-dir build --output-on-failure
powershell -ExecutionPolicy Bypass -File Tools/build-installer.ps1
```

`Tools/build-windows.bat` hace lo mismo. `node Tools/generate-schema.cjs` sincroniza los metadatos de interfaz tras editar `Parameters.h`. `Tools/package.ps1` genera el ZIP de entrega con hashes SHA-256.

## Integración continua (GitHub Actions)


## Pruebas

| Prueba | Qué cubre | Dónde corre |
|---|---|---|
| `StingDSPQA` | 47 comprobaciones del motor: afinación, FM, ring, filtros, LFO sync, ADSR, sustain, voice stealing, mono, legato, glide, latencia 0, estrés a 44,1/48/96 kHz | Windows (y GCC con `-include cstddef`) |
| `StingCompatibilityQA` | Parámetros originales intactos; INIT y Newstyle 1–3 idénticos a la línea base 0.1.1; benchmark | Windows |
| `StingPluginQA` | Procesador, presets, estado y guardado | Windows |
| `StingVST3QA` | Carga el VST3 real como host y comprueba latencia declarada | Windows |
| `EditorReuse` | Cierra y reabre el editor 10 veces en el orden de FL; comprueba que la interfaz vuelve a pintar | Windows con sesión gráfica |
| `Tools/ui-qa.cjs`, `ui-reopen-qa.cjs` | Interfaz web en tres tamaños y reapertura | Node + Playwright + Edge |

## Estructura del repositorio

```
.github/workflows/    CI: Windows + macOS (y publicación de releases al subir un tag vX.Y.Z)
Source/               Engine.h Parameters.h PolyBlep.h FactoryPresets.h Plugin.cpp/.h
Web/                  interfaz: index.html app.js modern.css style.css schema.js
Tests/ Tools/         pruebas y herramientas (instalador, esquema, conversión de presets)
Docs/                 arquitectura, portamento, interfaz, nombre en FL, análisis de bugs
Presets/ Examples/    Newstyle 1–6 (.stingpreset), informe de conversión, MIDI de ejemplo
QA/                   registros y capturas de pruebas de la entrega 0.1.7
ThirdParty/           JUCE (con un parche) y WebView2
Entrega_0.1.7/        binarios originales: VST3, Standalone e instalador
CMakeLists.txt        build (CMake + Ninja)
```

## Historial de versiones

| Versión | Cambios |
|---|---|
| 0.1.0–0.1.1 | Primer motor y presets, estética compacta y moderna, SIZE, LEDs y medidores; Newstyle 1–3 |
| 0.1.2 | Portamento y LEGATO mejorados, MIDI de ejemplo |
| 0.1.4 | Renombrado a **RADICAL KRICKER** (ejecutable, instalador, interfaz, bundle) |
| 0.1.5–0.1.6 | Cutoff más inmediato (0,75 ms), motor optimizado, **0 muestras de latencia** (antes 16) |
| 0.1.7 | Interfaz retenida por instancia para reapertura rápida |
| 0.1.19 | Windows: cerrar y volver a abrir la ventana es inmediato. Al cerrar, el navegador interno moría con la ventana del host y cada reapertura esperaba 3 s y recargaba la interfaz entera; ahora sobrevive siempre (también si el host destruye antes su propia ventana) y, si algo lo cierra, se detecta al momento. Pruebas nuevas en Windows que abren y cierran el VST3 real y cronometran hasta que el panel está en pantalla. |
| 0.1.18 | El teclado de KRICKER se ilumina con las notas que suenan: piano roll, teclado MIDI o teclado del ordenador del DAW (las notas fuera de C3–B4 encienden, más tenues, su tecla en el rango visible). Actualizaciones obligatorias: si hay una versión nueva firmada, una pantalla cubre el plugin y el audio se silencia hasta instalarla con un botón; si la descarga o la instalación fallan, se puede reintentar o seguir sin actualizar solo esa sesión. |
| 0.1.17 | La apertura animada sale solo al arrancar (una vez por sesión del DAW o del standalone); al cerrar y reabrir la ventana del plugin, o en otra instancia, el panel aparece al momento. Tirador en la esquina inferior derecha para agrandar o achicar la ventana arrastrando (70–150 %, mantiene la proporción; doble clic: 100 %) y el selector SIZE muestra el tamaño libre. Maquetación: la curva del filtro se ve entera, los valores de ADSR y DIST ya no tocan el borde, SYNC DIV respira y PW/FM quedan alineados bajo OSC 3. |
| 0.1.16 | Movimiento: apertura animada de ~1 s (emblema revelado con pincel, borde de luz, anillos, onda con muelle, KRICKER letra a letra, salida con zoom y fundido) a la frecuencia de la pantalla (120/144/240 Hz), saltable con clic o tecla y desactivada con «reducir movimiento»; potenciómetros y pantallas se deslizan al nuevo valor al cambiar preset o automatización; medidores con balística (ataque rápido, caída suave); paneles que entran escalonados; destello al cambiar preset; microanimaciones en botones, teclas, LEDs, diálogos y licencia. Un solo reloj que se para en reposo. |
| 0.1.15 | Revisión para producción: los presets NEWSTYLE 4–6 vuelven a cargarse desde el selector y las flechas; el medidor R se ve (estaba oculto) y L/R comparten aspecto; interfaz más fluida (refresco a 60 fps, potenciómetros y pantallas redibujados una vez por fotograma, medidores sin recalcular el diseño); la actualización automática se puede reintentar tras cancelar el aviso de administrador; al silenciar por licencia se cortan las voces colgadas |
| 0.1.14 | Modo Clean: filtro de salida de 8º orden (B7), mucho menos aliasing cerca de Nyquist; notas de release actualizadas |
| 0.1.13 | Interfaz más fluida (refresco a ~30 fps), barra y textos pulidos (idioma en la cabecera, valores y medidor legibles), limitador suave de salida (B6), cargar un preset ya no cambia el tamaño de ventana (B11) |
| 0.1.12 | Contador de demo con días y horas (6D 11H) |
| 0.1.11 | Presets Newstyle 4–6, pantalla de bienvenida (demo/clave/comprar), plugin ES/EN, manual PDF; voces robadas con fundido de 3 ms (sin clic), ruido independiente de la nota, tema visual pulido |
| 0.1.10 | Instalador pequeño de macOS sin dependencia de python3 |
| 0.1.9 | Licencias con Payhip y Cloudflare (respuestas firmadas Ed25519), actualizaciones automáticas con manifiesto firmado, instaladores de Windows y macOS con versión «última» en línea, cambios de *Mode*/*Quality* sin cortar voces, cola de notas sin bloqueos |
| 0.1.8 | Vigilante contra ventana en blanco al reabrir en FL; corrección del bucle de `createWebView`; CI de Windows; CI de Windows y macOS; README completo |

## Problemas conocidos y análisis de bugs

Informe completo con evidencias: [`Docs/ANALISIS_BUGS_v0.1.7.md`](Docs/ANALISIS_BUGS_v0.1.7.md). Pendientes principales:

- **Ventana en blanco al reabrir (B1)**: causa probable identificada (JUCE destruye la ventana nativa antes que el editor; el WebView2 en caché queda inutilizable). Corregido en 0.1.8 con vigilante; falta confirmarlo en FL Studio 26.
- **B2** (corregido en 0.1.9): cambiar o automatizar *Mode* o *Quality* ya no corta las voces que suenan.
- **B9** (corregido en 0.1.9): las notas del teclado de la interfaz llegan al hilo de audio por una cola sin bloqueos.
- **B10** (corregido en 0.1.9): el tail declarada pasa de 10 s a 4 s.
- **B3** (corregido en 0.1.11): ya no hay clic al robar la voz 17; la voz robada se apaga con un fundido de 3 ms.
- **B6** (corregido en 0.1.13): la salida ya no recorta en seco; por encima de −1 dBFS satura suave y nunca llega a 0 dBFS. Por debajo no cambia nada.
- **B11** (corregido en 0.1.13): LOAD de un preset ya no cambia el tamaño de ventana guardado.
- **B4** (intencionado): Attack y Release a 0 son cortes secos a propósito; los presets Newstyle los usan.
- **B7** (corregido en 0.1.14): el filtro de salida de *Clean* es un Butterworth de 8º orden a 0,45·fs: lo que se plegaría a 16 kHz baja de −22 a −49 dB y a 20 kHz de −13 a −29 dB; la banda audible queda igual o más plana.
- No se ha medido equivalencia con Serum ni con el Wasp original.

## Licencia y créditos

Código original del proyecto bajo **AGPL-3.0-or-later**, coherente con la opción de licencia abierta de la copia de JUCE incluida (con un pequeño parche para que WebView2 siga el cambio de ventana padre y se recupere de fallos de creación). Para distribuir una variante cerrada hay que revisar las licencias y disponer de las licencias comerciales aplicables. PolyBLEP: extracto de Martin Finke (licencia WDL/IPlug, ver cabecera de `PolyBlep.h`). WebView2: Microsoft (licencia en `ThirdParty/WebView2`). Más detalle en `Docs/FUENTES_Y_LICENCIAS.md` y `Docs/ARQUITECTURA_WASP.md`.

## Instaladores y descargas

Cada versión publicada en [Releases](../../releases) incluye:

| Archivo | Para qué |
|---|---|
| `RADICAL-KRICKER-Setup-windows-x64.exe` | Instalador completo de Windows x64. Instala el VST3 en `Common Files\VST3`, guarda una copia de la versión anterior y aparece en *Aplicaciones* para desinstalar. Admite `--silent` y `--wait` (espera a que el DAW suelte el archivo) y `--uninstall` |
| `RADICAL-KRICKER-Setup-macos.pkg` | Instalador de macOS (Apple Silicon e Intel, macOS 11+): VST3 en `/Library/Audio/Plug-Ins/VST3` y la app en Aplicaciones |
| `Kriker (Windows) - Instalador ultima version.exe` | Instalador pequeño (el que se vende): descarga siempre la última versión y comprueba su SHA-256 |
| `Kriker (macOS) - Instalador ultima version.pkg` | Igual para macOS |
| `*-VST3-*.zip`, `*-Standalone-*.zip` | Instalación manual |
| `latest.json`, `SHA256SUMS.txt` | Manifiesto de versión y sumas de comprobación |

**Avisos de seguridad del sistema.** Los instaladores **no están firmados** (los certificados de código son de pago). Windows puede mostrar SmartScreen: *Más información → Ejecutar de todos modos*. En macOS, la primera vez abre el `.pkg` con clic derecho → *Abrir*. En macOS el bundle solo lleva firma *ad-hoc*.

## Licencias de uso (Payhip + Cloudflare)

- El producto se vende en Payhip con claves de licencia. El plugin pide la clave en el botón **LICENCIA** de la barra superior.
- Un **Worker de Cloudflare** (`worker/kricker-license.js`, con KV) pregunta a Payhip si la clave es válida y la liga a **un solo equipo**. El plugin nunca conoce los secretos de Payhip; el KV guarda solo hashes.
- Sin clave hay una **demo de 7 días**. La fecha de inicio la recuerda el servidor, así que reinstalar no la reinicia. Cuando acaba, el sonido se silencia.
- El plugin vuelve a verificar la licencia cada 6 horas en segundo plano. Un fallo de red **nunca** quita una licencia pagada: hay 14 días de margen sin conexión. Si el servidor dice que la clave ya no es válida (reembolso, otro equipo), el cambio se aplica al reiniciar el plugin.
- Botón **Desactivar en este equipo** para mover la licencia a otro ordenador.
- Para ver el contrato y cómo desplegar el Worker: [`worker/README.md`](worker/README.md). Las compilaciones oficiales llevan `KRICKER_LICENSE_URL`, `KRICKER_PUBKEY` y `KRICKER_BUY_URL`. Si `KRICKER_LICENSE_URL` está vacío, el plugin queda abierto y sin licencia (compilación propia).
- Los códigos de error del Worker son: `invalid`, `unavailable`, `wrong_edition`, `expired`, `in_use`, `not_owner`, `bad_request`, `unauthorized`.

## Actualizaciones automáticas

- Cada 12 horas el plugin lee `latest.json` del Worker. Cada entrada de plataforma lleva una **firma Ed25519**; si la firma no es válida, la versión se ignora.
- Si hay una versión más nueva aparece un botón verde **ACTUALIZAR A x.y.z**. Al pulsarlo, el plugin descarga el instalador, comprueba que su SHA-256 coincide con el valor firmado y lo ejecuta.
- **Windows:** el instalador se lanza con permiso de administrador (aviso UAC) en modo `--silent --wait` y reemplaza el VST3 cuando cierras el DAW. **macOS:** se instala el `.pkg` tras pedir la contraseña; hay que reiniciar el DAW.
- Si `KRICKER_UPDATE_URL` o `KRICKER_PUBKEY` están vacíos, el actualizador queda desactivado.
- Las versiones anteriores a la 0.1.9 no incluyen actualizador: hay que instalar la 0.1.9 (o posterior) a mano una vez.

## Seguridad y límites

- Las respuestas de licencia llevan firma Ed25519 y un código aleatorio por petición: no sirven un servidor falso, el archivo `hosts` ni respuestas grabadas. El archivo local de licencia está ligado al equipo y firmado.
- **Ningún plugin local es imposible de crackear.** Quien parchee el binario puede saltarse la comprobación. Lo implementado sube el coste (no valen claves compartidas ni copiar archivos), pero no es inviolable.
- Las firmas de la actualización autentican el manifiesto y la descarga ante terceros, pero confían en la cuenta de Cloudflare. La firma de código con certificado reconocido sigue pendiente.
- La clave privada de firma está solo como secreto del Worker. No se guardan secretos en el repositorio.
- **AGPL:** el código se publica bajo AGPL-3.0-or-later. Vender binarios obliga a ofrecer el código fuente a los compradores. Para un plugin cerrado hace falta una licencia comercial de JUCE.

## Publicar una versión nueva

1. Subir la versión en `CMakeLists.txt`, `Tools/Installer.cs` y `Tools/Installer.manifest`, y actualizar el historial.
2. Lanzar el flujo de GitHub Actions *Build (Windows + macOS) and release* con el nombre de tag (por ejemplo `v0.1.10`). Compila, prueba y crea la release con todos los archivos de la tabla anterior.
3. Copiar `latest.json` y los dos instaladores completos a la KV del Worker (claves `rel:latest.json` y `rel:<nombre de archivo>`), con las URLs del Worker, para que el autoupdate y los instaladores «última versión» los encuentren.
4. Si cambian los instaladores pequeños, actualizar el archivo en Payhip.
