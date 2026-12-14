# RADICAL KRICKER

Sintetizador **VST3 para Windows x64** de Radical Records, pensado para sonidos *newstyle* (stabs, bajos, leads de pulso, timbres metálicos con FM y ring mod). Se inspira en la **arquitectura y la organización del Wasp clásico**, con una interfaz propia, moderna y compacta. Motor en C++ con JUCE; interfaz HTML + Canvas 2D dentro de WebView2.

> **Honestidad técnica.** Es una implementación independiente. **No se ha demostrado identidad sonora con el Wasp original**: no hay comparación A/B medida. No contiene binarios, gráficos ni presets de Image-Line. Wasp y FL Studio son nombres de Image-Line; este proyecto no está afiliado ni aprobado por ellos.

Versión actual del código: **0.1.8** (carpeta `Release_0.1.7/`, que conserva el nombre de la entrega original).

## Contenido

1. [Estado del proyecto](#estado-del-proyecto)
2. [Características](#características)
3. [Instalar y usar en FL Studio](#instalar-y-usar-en-fl-studio)
4. [Controles y recorrido de señal](#controles-y-recorrido-de-señal)
5. [Lista completa de parámetros](#lista-completa-de-parámetros)
6. [Presets](#presets)
7. [MIDI, mono, legato y portamento](#midi-mono-legato-y-portamento)
8. [Licencias (Payhip + Cloudflare)](#licencias-payhip--cloudflare)
9. [Compilar](#compilar)
10. [Integración continua (GitHub Actions)](#integración-continua-github-actions)
11. [Pruebas](#pruebas)
12. [Estructura del repositorio](#estructura-del-repositorio)
13. [Historial de versiones](#historial-de-versiones)
14. [Problemas conocidos y análisis de bugs](#problemas-conocidos-y-análisis-de-bugs)
15. [Licencia y créditos](#licencia-y-créditos)

## Estado del proyecto

| Área | Estado |
|---|---|
| Motor de audio (16 voces, 2 osciladores + sub, filtro, 2 LFO, 2 ADSR, distorsión) | Hecho. 47/47 pruebas de DSP pasan |
| Latencia añadida por el plugin | 0 muestras declaradas (Classic y Clean). El búfer de FL y de la tarjeta de sonido siguen aportando el suyo |
| Presets Newstyle 1–3 | Adaptaciones de `.fst` del usuario; **no** son reproducciones certificadas del DSP original |
| Ventana en blanco al reabrir en FL (0.1.8) | Arreglo con vigilante de reconstrucción, **sin verificar en FL Studio 26** |
| Licencias Payhip + Cloudflare | Worker probado (18 pruebas) y cliente implementado. **No desplegado**: falta tu cuenta de Cloudflare/Payhip y la URL |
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
- Sistema de licencias opcional (demo de 7 días + clave de Payhip), desactivado por defecto.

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

Once posiciones de fábrica: **00 INIT** (una sierra en OSC1, filtro abierto, OSC3 mudo, sin FM/ring/dual/distorsión/LFO; ataque 3 ms, release 120 ms), 01 Radical Stab, 02 Old School Hoover, 03 Metal FM, 04 Sub Pressure, 05 Ring Alarm, 06 Afterhours Pad, 07 Pulse Movement y **08–10 Newstyle 1, 2 y 3**.

- Los ocho primeros son sonidos propios. Los tres Newstyle son adaptaciones de los archivos `kaza wasp.fst`, `kaza y vilra wasp.fst` y `tremendo wasp.fst` aportados por el usuario. `Presets/NEWSTYLE_CONVERSION.json` conserva cada valor bruto, su destino y la traducción aplicada; `Presets/LEEME_NEWSTYLE.md` explica el alcance real (los mapeos de frecuencia, tiempo, FM y distorsión son explícitos pero **no medidos** contra el Wasp).
- Los tres Newstyle también están como `.stingpreset` independientes para cargarlos con **LOAD**.
- `.stingpreset` es el estado completo del plugin (XML binario de JUCE). **LOAD no abre `.fst`**; para convertir más presets del Wasp clásico existe `Tools/convert-wasp-presets.cjs` (los de Wasp XT requieren revisar sus funciones adicionales).
- `USER · MODIFIED` indica que has editado el sonido.

## MIDI, mono, legato y portamento

- Notas, velocidad, pitch bend ±2 semitonos, CC1 (LFO1), CC64 (sustain), CC120 (all sound off), CC123 (all notes off).
- **Mono + GLIDE ~120 ms + LEGATO**: desliza notas normales que se solapan en el Piano Roll de FL. Con LEGATO apagado hay portamento también entre notas separadas, con retrigger del ataque. GLIDE a cero = cambio de afinación inmediato.
- Las notas **Slide** nativas de FL Studio son para sus instrumentos; este plugin usa su portamento interno.
- Hay un MIDI de ejemplo en `Examples/` y la guía en `Docs/PORTAMENTO_0_1_2_ES.md`.

## Licencias (Payhip + Cloudflare)

Sistema opcional basado en la guía maestra de licencias de Radical Records. **Desactivado por defecto**: con `KRICKER_LICENSE_URL` vacío el plugin es totalmente abierto y no hace ninguna petición de red.

Con licencias activadas:

- **Demo**: 7 días gratis por equipo desde el primer arranque (configurable). Pasada la demo, el plugin se silencia y la interfaz abre el panel de activación.
- **Activación**: botón **LICENCIA** en la barra superior → pegar la clave de Payhip → **ACTIVAR**. **Una clave = un equipo**; se puede **desactivar** para pasarla a otro equipo; si un equipo no se ve en 15 días, la clave se libera sola.
- **Licencias permanentes o temporales** (3/12 meses, contadas desde la primera activación).
- **Nunca se bloquea a un cliente que pagó por un fallo de red o de Payhip**: 14 días de margen sin conexión. Una revocación o caducidad detectada en segundo plano se aplica al reiniciar el plugin, no a mitad de sesión.
- Todo el trabajo de red va en un hilo propio, **nunca en el hilo de audio**. La clave local se guarda cifrada y ligada al equipo (`%APPDATA%\Radical Records\Kricker\license.json`); copiar ese archivo a otro PC no sirve. No se envía el nombre del equipo ni del usuario: solo un hash SHA-256 del identificador de dispositivo.
- El Worker (`Release_0.1.7/Project/worker/`) guarda en KV solo hashes y fechas; los secretos de Payhip viven únicamente como *Secrets* de Cloudflare.

Puesta en marcha completa, variables, Payhip, cupones de prueba y soporte: `Release_0.1.7/Project/worker/README.md`. Para compilar con licencias:

```bat
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release ^
  -DKRICKER_LICENSE_URL=https://kricker-license.<tu-cuenta>.workers.dev ^
  -DKRICKER_BUY_URL=https://payhip.com/b/<id> -DKRICKER_DEMO_DAYS=7
```

Limitaciones: frena el reparto de claves, no el crackeo del plugin; KV tarda hasta ~60 s en propagarse. El cliente C++ no se ha probado contra un Worker real todavía.

## Compilar

Todo el código y las dependencias están en `Release_0.1.7/Project` (JUCE y WebView2 incluidos en `ThirdParty`). Necesitas Visual Studio 2022 o posterior (Desktop development with C++), Windows SDK y CMake/Ninja. Desde una consola x64 de Visual Studio, en `Release_0.1.7/Project`:

```bat
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release
cmake --build build --target Sting_VST3 Sting_Standalone StingDSPQA StingPluginQA StingVST3QA StingCompatibilityQA --parallel 4
ctest --test-dir build --output-on-failure
powershell -ExecutionPolicy Bypass -File Tools/build-installer.ps1
```

`Tools/build-windows.bat` hace lo mismo. `node Tools/generate-schema.cjs` sincroniza los metadatos de interfaz tras editar `Parameters.h`. `Tools/package.ps1` genera el ZIP de entrega con hashes SHA-256.

## Integración continua (GitHub Actions)

`.github/workflows/build-windows.yml` compila en `windows-latest` (MSVC + Ninja) cada cambio en `Release_0.1.7/Project`, ejecuta las pruebas, genera el instalador y sube como **artefactos descargables** el VST3, el instalador `.exe` y el Standalone. También se puede lanzar a mano (**Actions → Build Windows → Run workflow**). La prueba gráfica `EditorReuse` necesita una sesión de escritorio y se ejecuta de forma informativa. Para compilar el artefacto con licencias, define las variables del repositorio `KRICKER_LICENSE_URL` y `KRICKER_BUY_URL`.

## Pruebas

| Prueba | Qué cubre | Dónde corre |
|---|---|---|
| `StingDSPQA` | 47 comprobaciones del motor: afinación, FM, ring, filtros, LFO sync, ADSR, sustain, voice stealing, mono, legato, glide, latencia 0, estrés a 44,1/48/96 kHz | Windows (y GCC con `-include cstddef`) |
| `StingCompatibilityQA` | Parámetros originales intactos; INIT y Newstyle 1–3 idénticos a la línea base 0.1.1; benchmark | Windows |
| `StingPluginQA` | Procesador, presets, estado y guardado | Windows |
| `StingVST3QA` | Carga el VST3 real como host y comprueba latencia declarada | Windows |
| `EditorReuse` | Cierra y reabre el editor 10 veces en el orden de FL; comprueba que la interfaz vuelve a pintar | Windows con sesión gráfica |
| `worker/test_worker.mjs` | 18 pruebas del Worker de licencias con Payhip y KV simulados | cualquier sistema con Node (`node --test`) |
| `Tools/license-ui-qa.cjs` | Panel de licencia en un navegador con backend simulado | Node + Playwright |
| `Tools/ui-qa.cjs`, `ui-reopen-qa.cjs` | Interfaz web en tres tamaños y reapertura | Node + Playwright + Edge |

## Estructura del repositorio

```
.github/workflows/build-windows.yml   CI de Windows
Release_0.1.7/
  Radical Kricker Setup.exe           instalador de la entrega 0.1.7 (binario original)
  VST3/ Standalone/                   binarios de la entrega 0.1.7
  Presets/ Examples/ QA/              presets, MIDI de ejemplo, registros y capturas de pruebas
  ANALISIS_BUGS_v0.1.7.md             análisis de bugs
  Project/
    Source/    Engine.h Parameters.h PolyBlep.h FactoryPresets.h Plugin.cpp/.h License.h
    Web/       index.html app.js license.js modern.css style.css schema.js
    worker/    Worker de licencias, pruebas, smoke test y guía
    Tests/ Tools/ Docs/ ThirdParty/ (JUCE, WebView2)
```

## Historial de versiones

| Versión | Cambios |
|---|---|
| 0.1.0–0.1.1 | Primer motor y presets, estética compacta y moderna, SIZE, LEDs y medidores; Newstyle 1–3 |
| 0.1.2 | Portamento y LEGATO mejorados, MIDI de ejemplo |
| 0.1.4 | Renombrado a **RADICAL KRICKER** (ejecutable, instalador, interfaz, bundle) |
| 0.1.5–0.1.6 | Cutoff más inmediato (0,75 ms), motor optimizado, **0 muestras de latencia** (antes 16) |
| 0.1.7 | Interfaz retenida por instancia para reapertura rápida |
| 0.1.8 | Vigilante contra ventana en blanco al reabrir en FL; corrección del bucle de `createWebView`; CI de Windows; **licencias Payhip + Cloudflare** (opcionales); README completo |

## Problemas conocidos y análisis de bugs

Informe completo con evidencias: [`Release_0.1.7/ANALISIS_BUGS_v0.1.7.md`](Release_0.1.7/ANALISIS_BUGS_v0.1.7.md). Pendientes principales:

- **Ventana en blanco al reabrir (B1)**: causa probable identificada (JUCE destruye la ventana nativa antes que el editor; el WebView2 en caché queda inutilizable). Corregido en 0.1.8 con vigilante; falta confirmarlo en FL Studio 26.
- **B2**: cambiar o automatizar *Mode* o *Quality* con una nota sonando silencia todas las voces.
- **B3**: clic al robar la voz 17 en modo polifónico.
- **B9**: el hilo de audio usa `MidiKeyboardState` (con bloqueo); conviene una cola sin bloqueos.
- Ataque o release a 0 producen cortes secos; el ruido de los osciladores sigue la afinación; el filtro de salida de *Clean* atenúa poco cerca de Nyquist.
- No se ha medido equivalencia con Serum ni con el Wasp original.

## Licencia y créditos

Código original del proyecto bajo **AGPL-3.0-or-later**, coherente con la opción de licencia abierta de la copia de JUCE incluida (con un pequeño parche para que WebView2 siga el cambio de ventana padre y se recupere de fallos de creación). Para distribuir una variante cerrada hay que revisar las licencias y disponer de las licencias comerciales aplicables. PolyBLEP: extracto de Martin Finke (licencia WDL/IPlug, ver cabecera de `PolyBlep.h`). WebView2: Microsoft (licencia en `ThirdParty/WebView2`). Más detalle en `Docs/FUENTES_Y_LICENCIAS.md` y `Docs/ARQUITECTURA_WASP.md`.
