# RADICAL KRICKER: prompt para crear el vídeo promo con otra IA

Este documento es para generar el vídeo promo con una IA de vídeo: Veo 3 / Flow, Kling, Runway Gen-4, Sora, Higgsfield o Luma. El objetivo es un vídeo **100 veces más pro** que el actual y lleno de detalles que llamen la atención. Usa como base el vídeo que ya tenemos (`RADICAL-KRICKER-Promo-9x16.mp4`) y las imágenes de referencia de `ai-reference/`.

## Antes de empezar: las imágenes de referencia

Tus favoritas son la **4 (knob en macro)** y la **5 (túnel de onda)**, así que esos planos son los protagonistas (planos 4, 5 y 9). Todas las imágenes están en la carpeta `marketing/promo-video/ai-reference/` del repo. También te las paso en un zip.

> **IMPORTANTE:** el repo **RR-KRIKER es privado**, así que los enlaces de abajo **solo funcionan si has iniciado sesión en GitHub con tu cuenta**. Ninguna IA de vídeo puede abrirlos. Además, estas IAs no "leen" enlaces: las imágenes se **suben** al campo de referencias. El nombre de ese campo cambia según la herramienta: *Ingredients* (Veo/Flow), *Elements* o *Start/End frame* (Kling), *References* (Runway), *Image* (Sora/Luma).
> Para que los enlaces funcionen fuera, hay dos opciones: hacer el repo público o subir el zip a un sitio público (Drive con enlace abierto, por ejemplo).

| # | Archivo | Qué es | Enlace (GitHub) |
|---|---|---|---|
| 00 | `00-plugin-interface.png` | Interfaz real del plugin, plana: **la referencia principal de diseño** | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/00-plugin-interface.png |
| 01 | `01-logo-emblem.png` | Emblema RR | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/01-logo-emblem.png |
| 02 | `02-logo-banner.png` | Logo Radical Records | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/02-logo-banner.png |
| 03 | `03-frame-intro-logo.jpg` | Fotograma del vídeo actual: intro con el logo | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/03-frame-intro-logo.jpg |
| 04 | `04-frame-wide-3d.jpg` | Fotograma: plugin en 3D, plano general | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/04-frame-wide-3d.jpg |
| 05 | `05-frame-filter-closeup.jpg` | Fotograma: zoom al panel FILTER con el cursor girando CUT | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/05-frame-filter-closeup.jpg |
| 06 | `06-frame-osc-closeup.jpg` | Fotograma: zoom a OSC 1 | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/06-frame-osc-closeup.jpg |
| 07 | `07-frame-distortion.jpg` | Fotograma: zoom a DISTORSIÓN | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/07-frame-distortion.jpg |
| 08 | `08-frame-keyboard.jpg` | Fotograma: teclado con teclas pulsadas | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/08-frame-keyboard.jpg |
| 09 | `09-frame-outro.jpg` | Fotograma: tarjeta final con el CTA | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/09-frame-outro.jpg |
| 11 | `11-idea-1.jpg` | Idea 1: vista despiezada en capas | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/11-idea-1.jpg |
| 12 | `12-idea-2.jpg` | Idea 2: placa de circuito por dentro | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/12-idea-2.jpg |
| 13 | `13-idea-3.jpg` | Idea 3: seguir la señal | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/13-idea-3.jpg |
| 14 | `14-idea-4.jpg` | Idea 4: knob en macro | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/14-idea-4.jpg |
| 15 | `15-idea-5.jpg` | Idea 5: túnel de onda | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/15-idea-5.jpg |
| 16 | `16-macro-knob-new.jpg` | **Knob en macro, versión detallada** (tu favorita junto con el túnel) | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/16-macro-knob-new.jpg |
| 17 | `17-tunnel-new.jpg` | **Túnel de onda dentro del osciloscopio**, versión del vídeo | https://github.com/radicalrecordsvlc-sketch/RR-KRIKER/blob/main/marketing/promo-video/ai-reference/17-tunnel-new.jpg |

Enlace directo a la imagen (para pegar en una IA si el repo es público): cambia `github.com/.../blob/main/` por `raw.githubusercontent.com/radicalrecordsvlc-sketch/RR-KRIKER/main/`.

## Cómo usarlo (lo que mejor funciona)

1. **Genera plano a plano**, no los 42 s de golpe. Estas IAs hacen clips de 5 a 10 s, así que genera cada plano de la lista de abajo por separado y móntalos en CapCut, Premiere o DaVinci encima del audio que ya tenemos (`build/audio.wav` del vídeo actual, 160 BPM). Cada compás dura 1,5 s y cada tiempo 0,375 s.
2. **Usa un fotograma real como "start frame"** siempre que puedas (03 a 09). Así la IA parte del plugin de verdad y no se inventa otro.
3. **Los textos, rótulos y logos, ponlos en el editor, no en la IA.** Las IAs estropean las letras pequeñas de los paneles y los logos. En el prompt les pido que no escriban texto nuevo.
4. Pega siempre **el bloque de estilo (A) + el prompt del plano (B)** y añade el **negativo (C)** donde la herramienta lo permita.
5. Genera 3 o 4 versiones de cada plano y quédate con la mejor. Corta los planos en el golpe del kick.

---

## A · Bloque de estilo (pégalo al principio de cada plano)

```
Ultra-realistic 3D product commercial of a premium music software synthesizer called "RADICAL KRICKER",
vertical 9:16, 4K, 30 fps. The synth is a physical-looking black-glass hardware panel with deep red
(#ff1f3a) neon accents, brushed dark-metal knobs with red value arcs, glossy black and white piano keys,
small red LED indicators, thin red light rim around the chassis, exactly like the reference images
(keep the panel layout, colors and proportions of the reference; do not invent a different interface).
Dark studio environment: near-black background with crimson haze, volumetric red light beams from above,
floating bokeh particles, glossy reflective floor with a subtle red grid, soft reflections of the synth on
the floor. Cinematic lighting: strong red rim light, cool soft fill, specular highlights sliding across the
glass as the camera moves. Shallow depth of field, anamorphic lens flares, light film grain, subtle chromatic
aberration on fast moves, motion blur on whip pans. Energetic hard-dance / newstyle music video pacing at
160 BPM: every camera move and every cut lands on the kick drum, micro camera shake and light pulse on each
beat. Premium, aggressive, futuristic, Radical Records brand look.
```

## B · Lista de planos (42 s, 160 BPM)

Los tiempos coinciden con el audio actual. **Ref** indica qué imágenes subir para ese plano.

**Plano 1 · 0,0–3,0 s · Intro con el logo** · Ref: 03, 01, 02
```
Pitch-black void. Thin red light streaks race toward the camera, then converge into a glowing red emblem in
the center that ignites with an electric spark burst, embers and smoke wisps. The emblem flashes and
shatters into glowing glass shards that fly past the lens. Hard light flash on the final beat. No text.
```

**Plano 2 · 3,0–6,0 s · El plugin se despieza** · Ref: 11, 00, 04
```
Through the flying shards the synth appears floating in mid-air, seen from a dramatic low 3/4 angle.
It slowly EXPLODES into layers: the glass front panel, each module panel (filter, oscillators, LFOs,
envelopes, distortion, keyboard) lifts off on its own glowing plane at different heights, with red light
pillars connecting each layer to a circuit board at the bottom. The camera flies forward between the
floating layers, parallax everywhere, red dust in the air, reflections sliding on every glass panel.
On the beat, all layers snap back together into one solid synth with a bright pulse.
```

**Plano 3 · 6,0–9,0 s · Teclado y primeros "pitos"** · Ref: 08, 00
```
Smooth dolly in to the glossy piano keyboard at the bottom of the synth. A sleek white mouse cursor with a
red glow presses keys in rhythm; each pressed key lights up red from inside, emits a ring of light and
tiny sparks, and the key physically dips with a soft shadow. Small pulses of light run from the keys up into
the panel. Camera slightly tilted, shallow depth of field, foreground keys blurred.
```

**Plano 4 · 9,0–15,0 s · Filtro: knob en macro** · Ref: 16, 14, 05, 00
```
Extreme macro shot of the CUT knob on the filter panel, camera almost at panel level, background heavily
blurred into red bokeh. The knob is a real machined metal cylinder with fine knurled ridges, a red pointer
line and a red LED arc around it. The glowing cursor grabs it and turns it down slowly, then sweeps it up
fast: the red arc shrinks and grows, the small filter-response screen next to it shows a resonant curve
bending, dust particles vibrate on each kick, light reflections rotate around the knob's edge.
Slow-motion feel on the turn, then a fast whip pan out on the beat.
```

**Plano 5 · 13,5–15,0 s · Parón / drum fill: túnel de onda** · Ref: 17, 15
```
The camera dives into the small oscilloscope screen of the synth and goes THROUGH it: inside is an infinite
tunnel made of glowing red waveform rings that pulse with a drum fill, white-hot core in the center,
light streaks rushing past the camera, speed lines, slight fisheye distortion. At the end of the fill the
camera bursts out of the screen back into the studio.
```

**Plano 6 · 15,0–21,0 s · Dentro del plugin: la placa** · Ref: 12, 13, 06
```
The camera passes through the front glass of the synth into its interior: a dark circuit board with
red-glowing copper traces and black chips. Electric pulses race along the traces from the oscillator chip
to the filter chip to the amp chip to the distortion chip, perfectly on the beat; each chip lights up when
the pulse arrives, with tiny sparks and heat shimmer. Low gliding camera like a drone flying over a
miniature city at night, volumetric red light, shallow depth of field.
```

**Plano 7 · 21,0–27,0 s · LFO y envolventes** · Ref: 06, 00, 04
```
Back outside. Orbiting shot around the LFO and envelope panels. The cursor clicks a waveform button:
the button lights up red, a ripple of light spreads across the panel, and the waveform icon animates
(sine to square). Small LED meters bounce with the music. The envelope display draws its curve in light.
Camera orbits 30 degrees while slowly zooming, reflections streaming across the glass.
```

**Plano 8 · 25,5–27,0 s · Segundo parón (fill + riser)** · Ref: 11, 13
```
Tension build: the synth's panels start to vibrate and separate slightly, red light leaking from the gaps,
particles getting sucked toward the center, camera slowly pushing in, light intensity rising, then a
blinding red flash on the drop.
```

**Plano 9 · 27,0–33,0 s · Distorsión** · Ref: 16, 07, 00
```
Aggressive close-up of the DIST panel. The cursor turns the DRIVE knob to the max: the knob's red arc
fills, the panel heats up with an orange-red glow, heat distortion waves rise from it, sparks shoot out of
the knob's edge, the glass panel shows tiny glowing cracks that heal on each beat. Hard camera shake
synced to the kicks, quick snap zooms in and out.
```

**Plano 10 · 33,0–39,0 s · Toca el teclado + plano general** · Ref: 08, 04, 00
```
Fast cutting between: the cursor playing the keyboard (keys lighting up red, light waves rising from each
key) and a wide hero shot of the whole synth rotating slowly on its reflective floor, red beams sweeping
behind it, bokeh drifting, light sweep across the glass. Every cut on the kick.
```

**Plano 11 · 39,0–42,0 s · Cierre: el pitch cae y sale el logo** · Ref: 09, 01, 02
```
The camera pulls back fast from the synth while everything slows down and drops in pitch: the lights
dim and stretch downward, the synth sinks into darkness with a long red light trail. From the darkness the
glowing red emblem appears, sharp and clean, with a final light flash. Leave clean dark space below the
emblem for a call-to-action text added later.
```
En el editor, añade encima: "RADICAL KRICKER", "VST3 · WINDOWS · MACOS", "DEMO GRATIS 7 DÍAS" y "payhip.com/b/RfxtX".

## C · Negativo (en las herramientas que lo admitan)

```
new or invented text, garbled letters, misspelled words, watermark, extra logos, different synth design,
blue or green color scheme, cartoon, low poly, plastic look, warped knobs, melted keys, extra fingers or
hands, real human hands, flicker, jitter, low resolution, oversaturated, cluttered background
```

## Detalles que hacen que la gente se fije (añádelos a cualquier plano)

- **Cada kick:** pulso de luz roja en el borde del plugin, micro-sacudida de cámara y partículas que vibran.
- **Cada clic del cursor:** anillo de luz que se expande, chispa pequeña y el botón que se ilumina por dentro.
- **Cristal:** reflejos que se deslizan cuando se mueve la cámara, huellas o polvo sutil en el cristal en los planos macro.
- **Ambiente:** humo rojo bajo, haces de luz volumétricos, bokeh que flota, suelo brillante con reflejo.
- **Óptica:** lens flare anamórfico rojo, aberración cromática solo en los movimientos rápidos, grano de película fino.
- **Transiciones:** entrar *a través* de una pantalla o un cristal, barrido rápido con desenfoque de movimiento, flash blanco o rojo de 2 fotogramas en el drop.
- **Ritmo:** todos los cortes en el golpe del kick (cada 0,375 s), y los cambios grandes cada 4 u 8 compases (6 s o 12 s).

## Prompt corto (para las IAs que solo aceptan un prompt)

```
Vertical 9:16 ultra-realistic 3D commercial for the "RADICAL KRICKER" synthesizer plugin, based on the
reference images: black-glass hardware-style synth with red neon accents, metal knobs with red arcs, glossy
piano keys. A glowing mouse cursor turns knobs and presses keys; every action triggers light rings, sparks
and LED pulses. The camera dives inside the synth: exploded floating panel layers, a glowing red circuit
board with electric pulses racing between OSC, FILTER, AMP and DIST chips, a tunnel of red waveform rings
inside the oscilloscope. Dark crimson studio, volumetric red beams, bokeh, reflective floor, anamorphic
flares, shallow depth of field, motion blur, hard cuts and camera shakes on every kick at 160 BPM. Ends on
a glowing red emblem in darkness. No new text, keep the original interface design.
```
