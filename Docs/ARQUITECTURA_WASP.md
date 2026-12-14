# Estudio de Wasp y decisiones de implementación

Referencia: **Wasp clásico de Image-Line**, según la captura del usuario y el manual oficial, no el EDP Wasp de hardware ni el framework web wasp-lang/wasp. Fecha del estudio: 3 de diciembre de 2026.

## Lo documentado

El manual oficial describe tres fuentes osciladoras, dos LFO, dos ADSR, un filtro multimodo, ring modulation, FM, PWM y distorsión. CRS abarca ±3 octavas y FINE ±1 semitono. El mezclador permite aislar OSC1/OSC2; OSC3 tiene cantidad independiente y solo sierra/cuadrada. FM conecta la salida de OSC1 a la frecuencia de OSC2. Doble voz añade desafinación. PW empieza en una cuadrada simétrica en el extremo izquierdo.

LFO1 selecciona un destino entre tono conjunto de los osciladores principales, cutoff y anchura de pulso. LFO2 selecciona tono de OSC1, mezcla o amplitud. Ambos tienen cantidad, velocidad, sincronía al tempo y reinicio por nota. AMP y FILTER poseen ADSR separadas; LINK facilita su edición.

La tabla de Wasp XT aclara los seis filtros: LP 12 dB, LP FAT 24 dB, LP+NOTCH, doble notch, BP 24 dB y HP 24 dB. La propia captura clásica muestra los seis botones. XT añade otras funciones, entre ellas una envolvente de modulación, que no se incorpora en esta recreación del clásico.

## Grafo implementado

```text
MIDI → asignación de voces / bend / sustain / mono glide
         ├─ LFO1 → [tono OSC1+2 | cutoff | PW]
         ├─ LFO2 → [tono OSC1 | mezcla OSC1/2 | VCA]
         ├─ ADSR filtro → cutoff (+ KB TRACK)
         └─ ADSR amp → VCA

OSC1 ────────────────┐
  └── FM → OSC2 ─────┤→ mezcla lineal O1/O2 (o producto ring)
OSC3 (-1 oct OSC1) ──┘→ suma OSC3 → filtro por voz → VCA por voz
DUAL: segunda copia de osciladores y filtro, +7 cents, mezcla estéreo
→ suma de voces → DIST global / TONE → bloqueo DC → MASTER / protección
→ FIR 2:1 en Clean, o retardo equivalente en Classic → salida mono/estéreo
```

La visualización Canvas recibe estados reales y el osciloscopio recibe muestras de audio. El DSP se ejecuta en C++; el navegador nunca genera audio. La página y sus recursos están embebidos y no requieren una conexión de red.

## Lo que el manual no revela

No hay código original del sintetizador entre las fuentes encontradas. El manual no fija el tipo de implementación del filtro, sus curvas de resonancia, la relación exacta de FM, la ley de mezcla en modo ring, tiempos y curvas de ADSR, distribución estéreo de Dual ni el orden exacto del efecto de distorsión respecto al VCA y la suma polifónica. Tampoco mide tablas de onda o aliasing.

Estas partes son **decisiones propias pendientes de calibración**:

| Área | Decisión de esta versión | Comprobación pendiente con Wasp |
|---|---|---|
| OSC1/2 | Sierra, pulso, seno, tabla de ruido determinista de 2048 muestras | Polaridad, fase, espectro y tabla originales |
| OSC3 | Una octava por debajo de OSC1, hereda su tono | Relación exacta de sub y modulaciones heredadas |
| FM | Frecuencia instantánea = f2 × (1 + 4 × FM × OSC1), limitada a frecuencias positivas | FM lineal/exponencial, índice y comportamiento con frecuencia negativa |
| Ring | Producto OSC1×OSC2 reemplaza mezcla seca; sub se suma después | Papel del mezclador y ganancias originales |
| Dual | Segunda copia +7 cents, mezcla 70/30 y 30/70 | Desafinación, fases, niveles y estéreo originales |
| Filtro | SVF TPT estable con dos etapas para las cascadas, Q creciente | Topología original, sobrecarga, notch y resonancia |
| ENV | Cutoff multiplicado por 2^(ENV × envolvente) | Rango y mapeo originales |
| KB TRACK | Una octava de cutoff por octava de nota; referencia MIDI60 | Nota pivote y escala originales |
| ADSR | Segmentos lineales; A/D hasta 10 s, R hasta 10 s | Curvas, tiempos y retrigger originales |
| LFO | Por voz si RESET, fase libre compartida sin RESET; ruido sample-and-hold | Fases, tabla de ruido, frecuencias y divisiones originales |
| Dist | tanh con drive seguido de tono paso bajo; efecto global post VCA | Forma de transferencia y colocación originales |
| Classic | Formas discontinuas, sin corrección de aliasing | Aliasing y cuantización originales |

La nota del manual de XT sobre cambiar ruido de tabla por ruido blanco apoya usar ruido periódico como hipótesis para el clásico; no constituye una medición de la tabla original.

## Plan de calibración sonora

Necesita acceso autorizado al Wasp original o renders de referencia reproducibles. Ninguna prueba automatizada interna acredita identidad frente a un sintetizador que no se ha medido.

1. Renderizar a 44.1/48 kHz, sin efectos externos y a nivel conocido: A2/A3/A4/A5 de cada onda por separado, con filtro lo más abierto posible. Comparar afinación, forma, fase, espectro y aliasing.
2. Probar posiciones de CUT y RES 0/25/50/75/100 %, cada tipo de filtro, con las mismas notas y señales. Medir ganancia, pendiente, resonancia y posición de los notch.
3. Capturar ataques y releases para una cuadrícula de valores ADSR. Medir tiempos 10–90 %, curva de decay, sustain y comportamiento al retrigger.
4. Medir FM por parejas de senoides con varios intervalos; ajustar índice y respuesta de bandas laterales. Repetir ring, mezcla, pulse width y doble voz.
5. Capturar LFO a tempo fijo y varias divisiones, con RESET activado/desactivado. Ajustar profundidad, fase, ruido y seguimiento de tempo.
6. Barrer drive/tono y comparar armónicos a varios niveles. Verificar distorsión con acordes para determinar si el efecto es global o por voz.
7. Igualar niveles para comparaciones A/B; usar nulidad solo cuando las fases y algoritmos sean suficientemente deterministas. Crear un informe con errores numéricos y diferencias audibles antes de afirmar equivalencia.

Los presets de demostración se construyen sobre este motor; no son presets importados del Wasp ni garantizan recrear un tema concreto de newstyle.
