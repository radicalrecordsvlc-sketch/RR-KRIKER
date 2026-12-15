# Dirección acordada

Mantener la organización del Wasp clásico: filtro a la izquierda, osciladores encima, LFO en columna y dos ADSR centrales. Conservar cobre, verde, metal y paneles analógicos como identidad. Las mejoras deben facilitar programar sonidos newstyle.

## Incluido en 0.1.1

- Tamaño inicial más compacto y selector SIZE con memoria de elección.
- Paneles con mayor separación visual, pantallas y lecturas numéricas de más contraste.
- Aros de valor iluminados en los potenciómetros y luces de actividad de módulos.
- LEDs de MIDI y audio y medidores estéreo conectados al motor.
- Motor de dos osciladores principales más sub opcional, dos LFO, dos ADSR y seis filtros.
- INIT de sierra, automatización, presets, mono/glide, modo digital clásico y modo Clean 2x.

## Próximas mejoras propuestas, todavía no implementadas

- Calibración A/B con renders del Wasp original: prioridad frente a añadir más módulos.
- Mejoras medibles de osciladores: tablas y fase calibradas; reducción adicional de aliasing en FM y PWM rápida sin perder el modo clásico.
- Navegador de presets por categorías, búsqueda, favoritos y comparación A/B de sonidos.
- Indicadores de profundidad de modulación sobre los controles y ayudas contextuales sobre conexiones.
- Filtro/distorsión ajustados a mediciones, además de nuevas variantes opcionales si se acuerdan.

Estas propuestas no son prestaciones incluidas ni requisitos para abrir el plugin actual.

## Actualización 0.1.2: interpretación

Portamento con tiempo definido, funcionamiento entre notas separadas y opción LEGATO para notas solapadas. Conservación de envolventes y LFO durante el enlace, suavizado de velocidad, prioridad de última nota entre canales y corrección de notas repetidas. Incluye una guía para el Piano Roll, MIDI de ejemplo y pruebas de regresión contra el audio de 0.1.1. Se mantiene la identidad del VST3 y el banco de sonidos anterior.

## Kricker V2 en desarrollo

El proyecto V2 se compila aparte de RADICAL_STING. El sintetizador conserva la ruta de señal clásica cuando los efectos están desactivados. La edición RADICAL KRICKER FX tiene su propio identificador VST3, entrada y salida de audio y formato de preset. Las dos ediciones comparten la cadena de procesamiento.

- **Synth.** Dos rutas FM con textura White, Air o Comb 1–4, ocho tablas armónicas con representación por capas y morph, dos LFO dibujables y gestos editables de rebote, caída, trino y llamada. El randomize trabaja sobre parámetros habilitados del sintetizador y protege efectos y rutas.
- **FX Rack.** Ocho ranuras en serie. Catálogo de 19 efectos con controles, gráficos editables en Avanzado y presets por módulo. La matriz puede modular controles de una instancia. Se pueden añadir efectos desde Synth. El orden de la cadena se guarda aparte de los parámetros.
- **Dinámica y espacio.** Un compresor con Normal y Multiband, distorsión con tres bandas, Hyper / Dimension, cuatro modos de reverb y delay, Utility y Convolve con cuatro familias de impulsos propios. El máster del synth actúa después de la cadena cuando hay FX activos.
- **Glitch.** Stutter, Tape Stop, Reverse y Freeze. Puede compartir Motion o usar una curva de captura propia creada en el editor común.

El rack actual procesa en serie. Quedan pendientes los buses paralelos y splitters, la importación de impulsos externos en Convolve, la prueba manual en FL Studio y la comprobación completa del instalador en Windows. Las pruebas automáticas se ejecutan con `Tools/build-windows.bat`, `node Tools/studio-ui-qa.cjs` y `node Tools/random-qa.cjs`.
