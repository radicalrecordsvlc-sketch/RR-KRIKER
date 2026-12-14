# Portamento y LEGATO — actualización 0.1.2

Actualización del mismo RADICAL KRICKER. Conserva nombre, fabricante, identificadores VST3, los 49 parámetros anteriores y sus rangos. LEGATO se añade al final como parámetro número 50, apagado por defecto. Los presets antiguos se cargan con LEGATO apagado.

## Cómo hacer un slide en el Piano Roll

1. Selecciona **VOICE MODE → Mono** dentro de STING.
2. Pon **GLIDE en 120 ms**, como punto de partida. Usa clic derecho en el potenciómetro y escribe `0.12`; las unidades de entrada son segundos.
3. Activa **LEGATO**.
4. Dibuja dos **notas normales** y haz que la segunda empiece un poco antes de terminar la primera. Por ejemplo, C4 seguida de G4. Las dos notas tienen que solaparse realmente.

El tono pasa de la nota que está sonando a la nueva. Con GLIDE a 120 ms, el recorrido completo tarda aproximadamente 120 ms desde el comienzo de la segunda nota. Las envolventes, la fase de los osciladores y los LFO continúan durante el enlace. Una nota separada vuelve a comenzar con su propio ataque y afinación.

El archivo `Examples/Portamento - notas normales.mid` muestra notas solapadas y notas separadas a 140 BPM. Arrástralo al Piano Roll de STING y aplica los ajustes anteriores. El MIDI contiene notas y tempo; no cambia el preset del sintetizador.

## MONO sin LEGATO

Con LEGATO apagado, MONO vuelve a disparar el ataque de cada nota. Si GLIDE es mayor que cero, el portamento también funciona entre notas separadas, incluso si el release es cero o la voz ya se había apagado. El primer sonido tras preparar el plugin o pulsar PANIC empieza en su afinación correcta.

Si llega otra nota durante el recorrido, el nuevo slide parte del tono intermedio que estaba sonando, sin saltar al comienzo o al destino anterior. Al soltar la nota más reciente se vuelve a la última que continúe pulsada. También se gestionan notas repetidas de la misma altura y cambios de canal MIDI.

GLIDE mantiene su rango anterior de **0–500 ms**. Cero implica cambio inmediato de afinación. El tiempo se toma al comenzar cada recorrido; las automatizaciones del control afectan a los siguientes slides. Con LEGATO activado, una separación entre notas evita el slide, aunque todavía se oiga la cola de release anterior. En POLY, GLIDE y LEGATO no afectan a la interpretación.

## Diferencia con las notas especiales Slide de FL Studio

El triángulo Slide y el portamento nativo del Piano Roll son funciones de los instrumentos nativos de FL Studio. No se transmiten al VST como a esos instrumentos. Para STING utiliza notas MIDI normales, el modo MONO, GLIDE y LEGATO del propio plugin. También se conserva el pitch bend MIDI de ±2 semitonos.

Fuentes oficiales: [Image-Line: Slide Notes and Per Note Parameters on VSTs](https://support.image-line.com/action/knowledgebase?ans=592), [manual del Piano Roll](https://www.image-line.com/fl-studio-learning-content/fl-studio-online-manual/html/pianoroll.htm).

## Compatibilidad del sonido

Esta entrega se centra en la interpretación y las transiciones. Los algoritmos de osciladores, filtro, FM, distorsión y LFO conservan la implementación 0.1.1. Las pruebas comparan las muestras generadas por el motor anterior con las de esta entrega para INIT, Newstyle 1–3, Clean 2x, acordes con Dual y MONO con GLIDE a cero.

Los patrones MONO con GLIDE mayor que cero cambian deliberadamente: ahora el tiempo representa el recorrido completo y el deslizamiento puede funcionar entre notas separadas. Si un proyecto usa ese efecto, conviene escuchar su transición al actualizar. La versión 0.1.1 y su instalador se conservan en su entrega original.

Esta mejora no acredita identidad sonora con el Wasp original; la calibración A/B del motor sigue siendo una tarea distinta.
