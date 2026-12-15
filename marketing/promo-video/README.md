# Vídeo promocional de RADICAL KRICKER (9:16 · 48 s · Instagram / TikTok / Shorts)

Vídeo vertical hecho con la **interfaz real del plugin** (`Web/`) y el **motor de audio real** (`Source/Engine.h`):
un puntero entra, elige presets, gira potenciómetros (CUT, RES, FM, AMT, REL, DRV), pulsa RING MOD, DUAL, formas
de onda y modos de filtro, y toca el teclado. La cámara entra en 3D dentro del plugin y hace zoom a cada sección.
Sin voz: solo el sintetizador (presets de fábrica: Afterhours Pad, Radical Stab, Sub Pressure, Metal FM,
Pulse Movement, Old School Hoover, Newstyle 2 y 3), un bombo y efectos de transición generados.

## Regenerarlo
```bash
cd marketing/promo-video && ./build.sh
```
- `choreo.cjs`: guion único (notas, cambios de preset y de parámetros, puntero, cámara, rótulos). Lee los presets
  de `Source/Plugin.cpp` y `Source/FactoryPresets.h`, así que el vídeo siempre coincide con el plugin.
- `render-audio.cpp`: toca el guion con el motor real y genera `build/audio.wav` y los medidores/osciloscopio.
- `capture.cjs` + `overlay.js`: graba la interfaz fotograma a fotograma con un backend JUCE simulado que devuelve
  los valores y el osciloscopio del audio renderizado.
