# Revisión de Kricker 2.3.0

La revisión incorpora un modo Newstyle para el Randomize principal, Sampler Studio, dos bancos wavetable y el ajuste de pendiente del filtro. Las tarjetas del rack tienen medidores de entrada y salida independientes.

En 2.3 el rack muestra los gráficos y controles principales en cada tarjeta. Los ajustes finos están visibles en la misma tarjeta. Cambios del Synth incluyen LFO con herramientas en la superficie, ADSR con Hold y curvatura, marcos de fábrica accesibles por clic y ocho perfiles Newstyle.

## Alcance del rack

| Familia en Kricker | Organización y controles revisados |
|---|---|
| Filter | Corte y resonancia arriba. Pendiente, tipo, low cut y respuesta en la tarjeta |
| EQ | Ganancias a mano. Tres bandas editables, Q central y respuesta combinada |
| Drive | Selector Single Band / Multiband. Drive y forma en una banda o tres niveles de drive y dos cruces |
| Compressor | Modo y detector junto a la reducción medida. Umbral, ratio, ataque, release, makeup y mezcla visibles. Curva, knee y dos cruces ajustables en Avanzado |
| Delay | División, feedback y relación derecha visibles. Diagrama de ecos y modos Ping Pong, Stereo, Ducked y Tape |
| Reverb | Decay, predelay y damping visibles. Curvas de cola y algoritmos Hall, Room, Plate y Dark |
| Convolve | Biblioteca de espacios, carga de IR y controles de predelay, corte, tono y estéreo |
| Chorus | Rate, profundidad y anchura visibles. Detalle de voces, filtrado y retardo |
| Flanger / Phaser | Un módulo con selector de motor. Peine, profundidad y feedback para Flanger. Centro, etapas y expansión para Phaser |
| Hyper / Dimension | Anchura y foco. Ampliación estéreo derivada del procesador Radical Dimension |
| Pitch Shift | Semitonos, ventana y detune. Edición por arrastre, con Shift para ajuste continuo |
| Frequency Shift | Desplazamiento en hercios, fine y feedback, con dirección estéreo |
| Glitch | Captura, stutter, tape stop, reverse y freeze. Patrón de captura editable |

Utility y los tres divisores quedan en Routing. Los tipos Bitcrush, Ring Mod y Resonator se conservan para abrir los proyectos que los usaban. El rack tiene ocho instancias. Los parámetros por ranura, el orden y las rutas se guardan en la sesión.

Cada módulo tiene su motor y diseño en Kricker. El compresor usa división complementaria con cruces ajustables y Pitch Shift transpone por ventanas. La vista del delay representa el ajuste y el medidor del compresor lee la reducción real. Las referencias de organización fueron el rack expandible, los buses, las instancias repetidas y la edición directa. [Novedades de Serum 2](https://static.xferrecords.com/Serum%202%20What%27s%20New.pdf#page=11)

## Lista de entrega

- [x] Catálogo reducido, búsqueda, cadena por buses y vista individual.
- [x] Knobs con lectura física, entrada exacta y gráficos de edición.
- [x] Rutas directas de LFO y macros a Synth y FX, con arcos de profundidad y 12 filas persistentes.
- [x] Synth en una página, cinco bancos con 40 formas de onda y FM Noise independiente.
- [x] Mixer con once tiras, LFO visibles, salidas independientes y control de Filter 2 desde la matriz.
- [x] FX con LEDs estéreo por instancia y espacio propio para la cadena.
- [x] LFO compartido de 64 puntos con lápiz, línea y modo Envolvente. Presets de filtro y controles de pitch de ruido por ruta FM.
- [x] Cuatro LFO asignables, biblioteca de formas personales y editor de envolventes separado.
- [x] Tres osciladores con ciclo dibujable. Warp de fase sobre las ondas de OSC 1 y 2, y transformaciones Bend, Mirror, Fold y Sync suave en el editor.
- [x] Los 22 tipos internos generan una salida finita, modifican la señal de prueba y conservan la señal seca tras el fundido de bypass.
- [x] Pito Lab independiente con mezcla de gestos, dibujo, escucha y dos memorias de comparación.
- [x] Dos reproductores Sample con trim, raíz, loop y reverse. La sesión incluye las muestras estéreo.
- [x] Glitch, IR, splitters, duplicación e identidad VST3 independiente del instrumento.
- [ ] Verificar el escaneo, la reproducción y la reapertura de un proyecto en FL Studio 26.
- [ ] Firmar los ejecutables si se distribuyen con un certificado de firma de Radical Records.
