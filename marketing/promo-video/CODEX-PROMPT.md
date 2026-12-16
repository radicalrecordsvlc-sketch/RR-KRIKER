# Prompt para Codex: mejorar el vídeo promo de RADICAL KRICKER

Copia todo lo que hay debajo de la línea y pégalo en Codex, con el repo `radicalrecordsvlc-sketch/RR-KRIKER` conectado.

---

## Tarea

Mejora el vídeo promo vertical de **RADICAL KRICKER** (un sintetizador VST3 de newstyle) que se genera en `marketing/promo-video/`.

Quiero un resultado de anuncio profesional para Instagram/TikTok:
- Más detalle visual, mejores transiciones y efectos que llamen la atención.
- Todo sincronizado con el audio que ya tenemos.

**El audio no se toca**: es el definitivo. Tu trabajo es solo la imagen.

## Cómo funciona el proyecto (léelo antes de cambiar nada)

El vídeo se genera por código, fotograma a fotograma, sin edición manual. `marketing/promo-video/build.sh` hace esto:

1. `node export-timeline.cjs` lee la coreografía (`choreo.cjs`) y escribe `build/timeline.txt`.
2. `render-audio.cpp` se compila con g++ y renderiza el audio con el motor real del sinte (`Source/Engine.h`). Los samples son `samples/kick.wav` y `samples/fill.wav`, y los presets están en `user-presets/`. Escribe:
   - `build/audio.wav`
   - `build/meters.json`, con pico L/R y 256 muestras de osciloscopio por fotograma.
3. `capture.cjs` arranca 4 procesos en paralelo. Cada uno:
   - Abre la interfaz real del plugin (`Web/`) en Chromium (Playwright), a 1080x1920.
   - Inyecta `overlay.js`, que hace de backend JUCE simulado y además pinta la escena 3D, la cámara, el cursor, los rótulos y los efectos.
   - Llama a `window.__promoFrame(t)` en cada fotograma con un reloj virtual y guarda `build/frames/NNNNN.jpg`.
   - Antes del primer fotograma hace capturas de cada panel y las deja en `window.__shots`; se usan en la vista despiezada.
4. ffmpeg une los fotogramas con el audio, aplica loudnorm a −14 LUFS y escribe `RADICAL-KRICKER-Promo-9x16.mp4`.

Para probar un fotograma suelto sin pisar el render principal:

```bash
cd marketing/promo-video
node export-timeline.cjs && g++ -std=c++17 -O2 render-audio.cpp -o build/render-audio && ./build/render-audio build
FRAMES_DIR=/tmp/frames-test node capture.cjs 420 421     # renderiza solo el fotograma 420 (t = 14,0 s)
```

El render completo con `./build.sh` tarda unos 12 minutos con 4 procesos. Necesitas Node con Playwright y Chromium, g++ y ffmpeg.

## Lo que NO debes cambiar

- **El audio**: no toques
  - la sección "music" de `choreo.cjs`: notas, `presetAt`, `ramps`, `bends`, `drums` y `fx`;
  - `render-audio.cpp`;
  - `samples/`, `user-presets/` y `midi/`;
  - `Source/`.

  El audio es determinista (semilla fija), así que al regenerarlo debe salir idéntico. Comprueba al final que `build/audio.wav` no cambia: compara un hash antes y después.
- **La interfaz del plugin** (`Web/`): es el producto real y se muestra tal cual. Todos los efectos van en `overlay.js` (y en `choreo.cjs` solo en las partes visuales: `cursor`, `camera`, `captions`, `tunnels`, `macros`).
- **El formato**: 1080x1920, 30 fps, 42,0 s (1260 fotogramas), H.264 + AAC.
- **Los textos** en español y el CTA final:
  - "DEMO GRATIS 7 DÍAS"
  - "payhip.com/b/RfxtX"
  - "VST3 · WINDOWS · MACOS"
- **El render determinista**: nada de `Math.random()` sin semilla ni de `Date.now()` en `overlay.js`. Todo debe depender solo de `t`, porque los 4 procesos renderizan trozos distintos y tienen que encajar.
- No metas claves, tokens ni datos personales en el repo.

## El audio: mapa exacto para sincronizar

- **Tempo:** 160 BPM. 1 tiempo = 0,375 s; 1 compás = 1,5 s; 1 fotograma = 1/30 s. En el código: `D.bar` y `D.beat`, y `bar(n)` en `choreo.cjs`.
- **Kick:** suena en **cada tiempo** desde 3,0 s hasta 39,0 s, más un golpe en 39,0 s. Calla en los compases de drum fill. Los tiempos exactos están en `D.drums`, solo los de tipo `kicksample`.
- **Drum fills:** compases enteros (1,5 s) en **13,5 s, 25,5 s y 37,5 s**. Ahí no hay kick. Ahora mismo en esos fills va el túnel de onda (`D.tunnels`).
- **Risers:** de 0 a 1,5 s y de 24 a 27 s. **Whooshes:** 0,45 s antes de cada sección (2,55, 8,55, 14,55, 20,55, 26,55, 32,55 y 38,55 s).
- **Clics del ratón con sonido:** en cada `cursor` con `click:true` (están en `fx` como `click`).
- **Meters por fotograma:** `D.meters[frame] = [peakL, peakR, scope[256]]`, sacados del audio real. Úsalos para visuales que reaccionen al sonido.

Secciones (el preset y el movimiento de mando suenan de verdad en el audio):

| Tiempo | Preset | Lo que pasa en el audio | Rótulo |
|---|---|---|---|
| 0–3 s | Newstyle 1 | Riff con el filtro abriéndose desde 120 Hz con resonancia. Intro sin kick. | (intro con el logo) |
| 3–9 s | Newstyle 2 | Riff. A los 6 s el ratón pulsa Fa y el riff sube a Fa; a los 7,5 s vuelve a Do. | 16 VOCES |
| 9–15 s | Newstyle 1 | Cambio a filtro LP a los 9,45 s. CUT cierra (9,75–11,1 s), RES sube (11,4–12,3 s) y CUT abre (12,6–14,55 s). Fill a los 13,5 s. | FILTRO 6 MODOS |
| 15–21 s | Newstyle 2 | CRS del OSC 1 sube una octava (15,6–16,5 s) y baja (16,65–17,7 s). RING a los 18 s, DUAL a los 19,5 s. | OSC · RING · DUAL |
| 21–27 s | Newstyle 3 | Velocidad del LFO1 sube (21,75–23,25 s). Onda cuadrada a los 23,77 s (trino). Release sube (24,9–26,4 s). Fill a los 25,5 s. | 2 LFO · 2 ADSR |
| 27–33 s | Newstyle 2 | DRIVE sube (27,75–29,7 s). Filtro LP a los 30,3 s. CUT cierra a 150 Hz (30,45–31,5 s) y abre (31,65–32,7 s). | DISTORSIÓN |
| 33–39 s | Newstyle 1 | El cursor toca el riff en el teclado; sube una octava a los 36 s. Bend arriba a los 38,97 s. Fill a los 37,5 s. | PRESETS NEWSTYLE |
| 39–42 s | Newstyle 2 | Nota larga. **A partir de 40 s el pitch cae hasta el fondo** (los dos osciladores van a −36 semitonos, 40,0–41,85 s). | Tarjeta final + CTA |

## Lo que ya existe en `overlay.js` (mejóralo, no lo dupliques)

- **Escena 3D:** perspectiva, chasis con grosor, reflejo en el suelo, haces de luz, bokeh y cámara que orbita.
- **Cámara:** keyframes en `choreo.cjs` (`camera`), desenfoque de movimiento y separación RGB en los movimientos rápidos, y sacudida con cada kick.
- **Intro (0–2,6 s):** punto de luz con rayos, fogonazo, emblema RR con rayos y anillo, y el emblema estallando en cristales con fundido a blanco.
- **Vista despiezada (2,6–3,9 s):** los paneles llegan en capas 3D y encajan (usa `window.__shots`).
- **Placa de circuito (9,05–9,65 s y 27,05–27,77 s):** la cámara entra en la placa y un pulso corre hasta el chip FILTER o DIST.
- **Rayo de señal (20,6–21,5 s y 32,6–33,5 s):** OSC → FM → FILTER → AMP → DIST.
- **Túnel de onda** en los fills: anillos dentados hechos con el osciloscopio real, núcleo blanco y destello horizontal.
- **Knob en macro** al girar CUT (9,75–11,1 s) y DRIVE (27,75–29,7 s): moleteado, LEDs, escala grabada y pantalla con el valor.
- **Detalles:** chispas en cada clic, destello anamórfico en cada sección, borde del chasis que late con el kick, rótulos con glitch y tarjeta final.

## Lo que quiero que mejores (por prioridad)

1. **Sincronía perfecta:**
   - Todo cambio de plano, flash o transición cae exactamente en un kick, en el inicio de un compás o en un whoosh.
   - Haz un helper `beatAt(t)` / `kickEnv(t)` y úsalo en todo.
   - Comprueba con fotogramas sueltos que lo que hace el ratón (girar CUT, pulsar RING, etc.) se ve en el mismo momento en que suena.
2. **Visuales que reaccionen al audio real:** usa `D.meters` en todo el vídeo, no solo en el túnel.
   - Glow del chasis y bloom según el pico.
   - Partículas que salten con el kick.
   - El osciloscopio del plugin proyectado en 3D detrás del plugin.
   - Rayos de luz que pulsen.
3. **Transiciones más pro entre secciones** (3, 9, 15, 21, 27, 33 y 39 s): variadas, nunca la misma dos veces seguidas. Ideas:
   - "whip pan" con desenfoque direccional;
   - zoom a través de un knob o de la pantalla;
   - corte por luz o fogonazo;
   - plano que se desliza en 3D;
   - glitch RGB de 3–4 fotogramas en el kick.
4. **Más detalle en los primeros planos:**
   - Brillo especular que recorre los knobs al girar.
   - Polvo y huellas sutiles en el cristal.
   - Profundidad de campo real (lo lejano desenfocado).
   - Teclas que se hunden con sombra.
   - LEDs que se encienden en los botones al pulsar.
5. **Cierre (39–42 s):** que la caída de pitch se vea.
   - El plugin se hunde o se estira hacia abajo y las luces se apagan bajando con la nota.
   - Luego la tarjeta final con el logo y el CTA, con un golpe de luz.
6. **Acabado final:**
   - Etalonaje rojo/negro coherente.
   - Grano de película fino.
   - Viñeta.
   - Aberración cromática solo en los momentos rápidos.
   - Bloom en las luces. Ojo: en CSS/Chromium cuidado con el rendimiento; si un efecto multiplica el tiempo de render por más de 2, búscale una alternativa.
7. **Legibilidad en móvil:** que los rótulos se lean bien y no tapen lo importante. Deja libre la parte de abajo, donde Instagram pone su interfaz (unos 250 px).

## Cómo trabajar

- Trabaja en una **rama nueva** (por ejemplo `promo-video-v2`) y no hagas push a `main`. Al terminar, abre un pull request con:
  - un resumen de cada mejora y en qué segundo se ve;
  - 6–8 fotogramas de ejemplo antes y después (en el PR o en `marketing/promo-video/mockups/`).
- Antes de lanzar el render completo, prueba cada efecto con fotogramas sueltos (`FRAMES_DIR=... node capture.cjs N N+1`) y míralos.
- Al final ejecuta `./build.sh` entero y comprueba lo siguiente:
  - El MP4 dura 42,0 s, en 1080x1920 a 30 fps.
  - `build/audio.wav` es idéntico al de antes (mismo hash).
  - No hay errores de página en el log de `capture.cjs`.
  - El tiempo total de render no se ha más que duplicado.
- Actualiza `marketing/promo-video/README.md` con los efectos nuevos.
- Haz commits pequeños con mensajes claros.
