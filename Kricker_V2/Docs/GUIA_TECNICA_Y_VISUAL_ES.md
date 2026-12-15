# Radical Kricker V2 · guía técnica y visual

## 1. Diagnóstico

En las primeras revisiones, los controles de FX competían con el catálogo y los ajustes de ruteo. El filtro estaba a la izquierda y para dibujar un LFO había que abrir un editor secundario. El Mixer podía parecer inactivo hasta cambiar de modo. La revisión coloca filtros a la derecha, hace el dibujo accesible desde Synth y Mixer, y activa el ruteo del Mixer al editar una tira.

## 2. Visión de WASP

Mantener el sonido Classic Digital y el manejo rápido de los pitos de Newstyle. Un gesto de pitch debe poder tocarse, editarse, repetirse y separarse del timbre. El mismo instrumento debe admitir un parche clásico sencillo y una cadena estéreo con buses y muestras.

## 3. Páginas y módulos

**Synth** reúne osciladores, ruido FM, filtro, sub, envolventes, macros, LFO y Randomize. **Mixer** reúne fuentes y efectos por ruta, con el mismo editor LFO abajo. **FX Rack** muestra la cadena y un selector de módulos. **Pito Lab** concentra gestos y comparación. La matriz, el editor de Motion y la configuración FM se abren encima de la página. Calidad, volumen y preset permanecen en la barra superior o inferior.

## 4. Identidad visual

Grafito azulado `#101E2B`, metal `#2C3C4C`, cavidad `#0A1524`, señal menta `#89EFD9`, modulación azul `#57BDF4` y cobre WASP `#FFAF62`. Los bordes iluminados dan relieve a botones, faders y módulos. Controles de estado combinan texto, icono y color. Para un tema de alto contraste, conservar luminancia y jerarquía, con indicadores distintos para actividad y bypass.

## 5. FX

Trece familias, Utility y tres splitters, ocho ranuras, cadena Main y dos buses. El botón **+ Añadir** abre un catálogo buscable. Cada tarjeta tiene señal estéreo, bypass, mandos principales, edición gráfica y menú de copiar, enrutar, reordenar o quitar. En Compressor se elige Normal o Multiband y detector Peak, RMS o Adaptive. En Multiband se arrastran los dos cruces. Glitch conserva patrón de captura y reproducción dentro del rack. Convolve admite IR propio. La edición VST3 Kricker FX usa el mismo rack sobre una pista.

Para ampliar, priorizar guardado de cadenas, limitación y un transient shaper. Shimmer, grain delay, dinámica espectral y más variantes de color merecen pruebas propias antes de entrar al catálogo. La estructura de cadenas y las superficies de edición se estudiaron en las referencias oficiales. [Xfer Records](https://static.xferrecords.com/Serum%202%20What%27s%20New.pdf#page=11) · [FatSaw Liquid X PRO](https://fatsaw.com/liquid-x-pro/)

## 6. Mixer

Cinco fuentes, dos filtros estéreo y cuatro retornos o salidas. Las fuentes tienen fader, panorama, mute, solo y ruta. OSC 1/2 pueden repartir su señal entre los dos filtros. Hay envíos A/B por canal y salida independiente para cada retorno. Los filtros tienen mezcla húmeda y seca. Utility permite ajustar ancho, polaridad y mono en graves dentro del rack. La vista simple esconde los envíos y deja el ruteo principal. El medidor de cada tira muestra picos estéreo. RMS/LUFS y fase en cada tira quedan para una ampliación.

## 7. Síntesis, ondas y FM

Dos osciladores principales con Waveform o Sample, sub, oscilador auxiliar y ruido. Selección de banco arriba, visualización grande, cinco bancos de ocho formas, morph y warp de fase. Muestras mono/estéreo WAV, AIFF o FLAC con raíz, límites, bucle y reverse. FM recíproca con seis texturas, pitch de ruido, tono, mezcla y grano. Mono, legato, glide y anillo disponibles. Filter 1 tiene doce presets iniciales y biblioteca local de usuario, con corte y resonancia editables en el gráfico. Filter 2 añade su ruta propia en Mixer.

Unison con más voces, fase aleatoria, editor de tablas originales, variantes de warp, AM y FM exponencial o por operadores necesitan un mapa de controles y mediciones de aliasing antes de incorporarse. Comb, vocales y formantes tienen prioridad para Newstyle tras comprobar el coste de voz.

## 8. Modulación

Dos ADSR con nodos ajustables, Motion de 16 pasos, dos LFO de 64 puntos con lápiz, línea, rejilla y modos Libre, Retrigger y Envolvente. La matriz conserva doce rutas y cuatro macros. Arrastra una fuente hacia el mando y ajusta la profundidad con el arco azul. Velocity, rueda de modulación, nota y envolventes son fuentes. Pitch bend se aplica a la afinación. Aftertouch, MPE, envolventes multisegmento, límites por ruta y curvas de polaridad avanzadas se validarán como ampliaciones. [Controles de modulación de referencia](https://static.xferrecords.com/Serum%202%20What%27s%20New.pdf#page=14)

## 9. Pito Lab

Selecciona dos gestos, ajusta morph, semitonos y ciclo, dibuja y aplica al LFO 1. Escucha una secuencia y captura A/B para comparar timbre y gesto durante la sesión. La configuración de Randomize añade control de objetivos, semilla y límites. Resampling, capturas, granular, generadores de impactos y modulación caótica quedan como línea experimental.

## 10. Randomizer

Variación cercana o exploración, semilla reproducible, grupos y asignación por control. Se pueden fijar límites y bloquear parámetros. Mantener el gesto protege el dibujo, el pitch y la articulación. Los FX, su orden, los buses y el volumen general quedan fuera de la generación. El historial y los favoritos previenen perder una variante. Los perfiles por género o familia, coherencia por oscilador y un historial con redo se plantean como ampliación.

## 11. CPU

El audio usa memoria preasignada para la mezcla. Tablas compartidas entre instancias, ruta clásica de coste reducido y convolución preparada fuera del procesamiento de audio. Los datos visuales de muestras se transfieren al cambiar el contenido. Clean 2x es una opción de calidad frente a Classic Digital. Medir a igual buffer y voz, incluyendo tamaño de IR y carga de rack. Modo Eco, tiempo de DSP por módulo y SIMD requieren perfiles por función antes de asumir una mejora.

## 12. Crear un preset

Pulsa **Init**, elige una onda para OSC 1 y abre el filtro desde el gráfico. Sube OSC Balance si quieres sumar OSC 2. Dibuja LFO 1 y arrástralo al pitch o cutoff. Para mantener graves limpios envía Sub a Direct. Añade Drive o Delay en FX y guarda el preset.

## 13. Crear una variación

Abre el desplegable de Randomize, activa solo ondas y FM y conserva el gesto. Genera, escucha y ajusta la intensidad. Usa la semilla o captura A/B en Pito Lab. Guarda la toma útil en favoritos o como preset.

## 14. Usar Pito Lab

Mezcla Rebote con Trino, acota el recorrido, cambia el ciclo, y añade una caída dibujada a mano. Pulsa **Probar gesto**. Captura A, varía timbre y captura B. Carga A o B para recuperar su estado sin tocar el rack.

## 15. Prioridad 1.0 del mapa de trabajo

Flujo de cuatro páginas, compatibilidad del motor clásico, control de recursos, muestra persistente, LFO dibujable, ruteo verificable, rack estable y distribución de Windows. La numeración de este mapa sigue el prompt y es independiente de la versión del ejecutable.

## 16. Prioridad 1.5 del mapa de trabajo

Biblioteca de tablas y presets con etiquetas, guardar racks y módulos propios, presets de FM, ASDR ampliada, más opciones de fase, medidores RMS, menú MIDI y pruebas de accesibilidad y de varios hosts.

## 17. Funciones experimentales 2.0 del mapa de trabajo

Captura y remuestreo de Pito Lab, dibujo espectral, rutas FM avanzadas, macros con fuentes auxiliares, generadores de texturas, perfiles probabilísticos y formatos adicionales si su validación lo permite.

## 18. Riesgos técnicos

Clicks al cambiar rutas y algoritmos, desacople entre gráfico y ganancia, aliasing en FM o warp, acumulación de graves al combinar buses, archivos embebidos grandes y regresión de automatización. Se mitigan con fundidos, medición, límites de carga, IDs añadidos en cola y pruebas con sesiones y muestras reproducibles.

## 19. JUCE y C++

Mantener estado automatizable en APVTS y los archivos embebidos en ramas de estado versionadas. Abrir diálogos, decodificar y generar tablas en el hilo de control. Intercambiar punteros de buffers preparados al inicio del bloque. Separar tests del motor, envoltorio VST3 e interfaz. Comparar offline y reproducción en tiempo real antes de certificar cada host.

## 20. Wireframes

```text
SYNTH     [OSC 1: onda + ruido] [OSC 2: onda + ruido] [FILTER]
          [macros / conexiones] [envelopes]   [LFO editable]
MIXER     [fuentes] [filtros] [retornos / salidas]
          [LFO editable] [macros]
FX        [cadenas] [tarjetas con mandos]        [+ Añadir]
PITO LAB  [gestos A/B] [curva editable] [escucha y comparación]
```

## 21. UI reutilizable

Panel metálico, knob con arco y entrada exacta, fader con medidor doble, tira de bus, selector de banco, gráfico con manejadores, botón de fuente arrastrable, biblioteca buscable, tarjeta de FX y menú de acciones.

## 22. Pruebas con usuarios

Pedir a un productor nuevo y a uno que use Serum que creen el mismo pito, cambien su caída, dejen el sub limpio, dupliquen un efecto y recuperen una variante. Registrar pasos, tiempo, errores y controles que no encuentran. Repetir a escala Fit y con monitor grande.

## 23. Criterios de mejora

Como objetivos, dibujar y asignar un LFO en menos de 30 segundos, añadir un FX en dos clics, recuperar sesión y muestras sin cambios, mantener la latencia declarada, conservar bypass seco y evitar asignaciones en el hilo de audio. Medir el uso de CPU con 16 voces, misma frecuencia de muestreo y mismo buffer. La comparación comercial con otros instrumentos y el escaneo de esta compilación en FL Studio requieren pruebas separadas.
