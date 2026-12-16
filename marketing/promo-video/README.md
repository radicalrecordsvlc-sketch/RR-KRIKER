# RADICAL KRICKER · Promo vertical

[Vídeo de 42 s](RADICAL-KRICKER-Promo-9x16.mp4) para Instagram, TikTok y Shorts. El montaje usa la interfaz de `Web/`, los presets Newstyle 1, 2 y 3 y el motor de `Source/Engine.h`. Se exporta en 1080 × 1920, a 60 fps, con vídeo H.264 y audio AAC a 48 kHz.

## Guía de visionado

Los enlaces abren comparativas del mismo instante antes y después del cambio. La numeración de los JPG corresponde al original de 30 fps. La primera columna indica los segundos del montaje.

| Tiempo | Imagen | Comparación |
| --- | --- | --- |
| 0–3 s | El punto de luz atraviesa el humo. El emblema RR aparece a 0,75 s y se rompe a 2,25 s. Los paneles de la interfaz se ensamblan con el primer bombo. | [Emblema](mockups/v2-00041.jpg) |
| 3–9 s | Las trazas del osciloscopio se proyectan detrás del instrumento. Las teclas se hunden al pulsar Fa a 6 s y Do a 7,5 s. | [Proyección](mockups/v2-00120.jpg) · [Fa](mockups/v2-00180.jpg) |
| 9–15 s | La cámara entra en el circuito FILTER. Se activa LP a 9,45 s y el indicador de CUT sigue el barrido logarítmico hasta 260 Hz. El primer túnel empieza a 13,5 s. | [CUT](mockups/v2-00315.jpg) · [Túnel](mockups/v2-00420.jpg) |
| 15–21 s | Salida del túnel con luz blanca y acercamiento a CRS. El foco pasa a RING a 18 s y a DUAL a 19,5 s. | [RING](mockups/v2-00540.jpg) |
| 21–27 s | Un pulso recorre los módulos. El puntero ajusta LFO 1, selecciona la onda cuadrada y mueve el release. El segundo túnel desemboca en la placa. | |
| 27–33 s | La señal llega al chip DIST. Un reflejo recorre el mando DRIVE mientras sube a 20 dB. La cámara vuelve al filtro antes del clic de LP a 30,3 s. | [DIST](mockups/v2-00810.jpg) |
| 33–39 s | Un destello RGB de 133 ms y el barrido de señal dan paso al riff. El salto de octava a 36 s desplaza el puntero a la derecha del teclado. El último túnel arranca a 37,5 s. | |
| 39–42 s | El último bombo revela la oferta. La rampa de afinación de los osciladores lleva el instrumento y las luces hacia abajo. El enlace queda visible hasta el último fotograma. | [Cierre](mockups/v2-01218.jpg) |

## Sincronización

- `choreo.cjs` define las posiciones de cámara, las acciones del puntero, los rótulos y los insertos. El tempo es de 160 BPM, con 0,375 s por tiempo y 1,5 s por compás.
- La cámara, el puntero, los controles y los efectos se evalúan cada 1/60 s. El espaciado de las ondas, el tiempo de exposición y la duración de los destellos se mantienen en unidades de tiempo. La sacudida de la cámara sigue una curva más suave entre golpes.
- El motor sigue generando 30 mediciones por segundo. En los instantes intermedios, `capture.cjs` analiza `build/synth.wav` 800 muestras más adelante a 48 kHz. Utiliza la misma ventana de pico de 1.600 muestras y las últimas 512 muestras para obtener 256 puntos de la onda. Se conservan el WAV original y los datos de `meters.json`.
- `capture.cjs` entrega a `overlay.js` los tiempos de `kicksample` y los medidores por fotograma. `kickEnv(t)` toma el golpe más reciente, redondeado al fotograma más cercano. Durante los tres redobles no hay pulsos de bombo.
- `beatAt(t)` obtiene los picos L/R y las 256 muestras del osciloscopio. La iluminación, los reflejos, las partículas y los túneles usan esos datos. La estela de la proyección consulta ventanas anteriores de audio, de forma que cada proceso pueda empezar en cualquier punto.
- El reloj virtual actualiza la interfaz antes de dibujar cada fotograma. Las texturas de vidrio, el humo y el grano parten de semillas fijas. El desenfoque depende del plano focal y la separación de color se reserva para movimientos rápidos. Los rótulos y la oferta dejan libres los últimos 250 px.

## Generar el vídeo

Se necesitan Node.js, Playwright con Chromium, un compilador g++ compatible con C++17 y ffmpeg con libx264 y AAC.

```bash
cd marketing/promo-video
./build.sh
```

El script exporta la secuencia, compila el motor y escribe el WAV y los medidores en `build/`. Cuatro procesos capturan 2.520 imágenes en intervalos de 1/60 s. El montaje conserva la normalización original a −14 LUFS y reemplaza el MP4 del directorio.

### Probar un fotograma sin reemplazar el vídeo

Desde esta carpeta, prepara los datos si todavía no existen.

```bash
mkdir -p build
node export-timeline.cjs
g++ -std=c++17 -O2 render-audio.cpp -o build/render-audio
./build/render-audio build
```

El límite superior de la captura es exclusivo. Este ejemplo guarda el fotograma de 14 s en `build/pruebas/00840.jpg`.

```bash
FRAMES_DIR=build/pruebas node capture.cjs 840 841
```

### Comprobar el resultado

```bash
sha256sum build/audio.wav
ffprobe -v error -show_entries stream=codec_name,width,height,avg_frame_rate,nb_frames:format=duration RADICAL-KRICKER-Promo-9x16.mp4
```

El SHA-256 del WAV de referencia generado con el guion de `65235ef` es `716d36bd5f64e99f79914436a6133c5d0b15c64f73e6ee2697b172e66d8d01d6`. La comparación se hace sobre el WAV previo a la normalización y a la compresión AAC.

### Conservar el AAC publicado

El WAV coincide con la referencia. Distintas versiones de ffmpeg pueden codificar ese WAV de forma diferente. Para la entrega se han copiado los paquetes AAC del vídeo de `65235ef` junto con la imagen H.264 del nuevo render. Estos comandos permiten repetir el paso sin recodificar ninguna pista.

```bash
git show 65235ef:marketing/promo-video/RADICAL-KRICKER-Promo-9x16.mp4 > build/original.mp4
ffmpeg -y -i RADICAL-KRICKER-Promo-9x16.mp4 -i build/original.mp4 \
  -map 0:v:0 -map 1:a:0 -c copy -movflags +faststart build/entrega.mp4
ffmpeg -v error -i build/entrega.mp4 -map 0:a:0 -c copy -f hash -hash sha256 -
```

El hash de la pista AAC es `64e90df71b01d11bb5e72c5ddced408182355231e4004dfe2ff976fcc743c001`.
