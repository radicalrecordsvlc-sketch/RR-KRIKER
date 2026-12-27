# Newstyle 1–6 para RADICAL KRICKER

**Newstyle 4, 5 y 6** (posiciones 11, 12 y 13) son presets propios de Radical Records guardados directamente con el plugin. Están en `Presets/Radical/` y `node Tools/import-stingpresets.cjs` los añade a `Source/FactoryPresets.h`. Lo que sigue se refiere solo a Newstyle 1–3.

Incluidos en el selector de fábrica, posiciones 08, 09 y 10. También se incluyen archivos independientes `.stingpreset` para cargarlos con **LOAD**. Necesitan esta versión de STING; el Wasp original no entiende este formato.

| Nombre en STING | Archivo proporcionado |
|---|---|
| Newstyle 1 | kaza wasp.fst |
| Newstyle 2 | kaza y vilra wasp.fst |
| Newstyle 3 | tremendo wasp.fst |

Los tres archivos identifican el plugin como **Wasp**, aunque dos estaban guardados en una carpeta llamada Wasp XT. Su evento nativo 213 contiene la versión 1, 41 enteros de parámetros y un byte de estado adicional usado para LINK. La lista y orden de parámetros se contrastaron con los nombres expuestos por el motor Wasp instalado localmente. No se distribuye ese motor ni se ha incorporado código suyo.

Se han traducido: formas, afinaciones, suboscilador y su nivel, mezcla, pulse width, FM, ring, las dos ADSR, keyboard tracking, tipo/corte/resonancia/cantidad de envolvente del filtro, formas/destinos/cantidad/velocidad/sync/reset de ambos LFO, distorsión/drive/tono, doble voz y LINK. No se ha detectado una MOD ENV de XT en estos estados.

El ajuste grueso de STING ahora admite fracciones de semitono, y las envolventes permiten ataque/release cero y tiempos cortos. INIT mantiene sus tiempos de 3 ms y 120 ms. MASTER se sitúa a −12 dB para disponer de margen; no se ha importado la ganancia del canal o del mezclador de FL Studio. Se usa el motor Classic Digital.

## Alcance real de la conversión

**Son adaptaciones completas de los controles al motor STING, no reproducciones sonoras certificadas del DSP de Image-Line.** `NEWSTYLE_CONVERSION.json` conserva cada valor bruto, su destino, la traducción aplicada y el SHA256 del archivo de origen. Los parámetros no se han inventado a partir del nombre del preset. Sin embargo, las curvas exactas de frecuencia, tiempo, FM y distorsión del Wasp no se han medido: los valores físicos siguientes son mapeos explícitos de STING y pueden producir diferencias audibles.

- Controles de nivel: valor bruto / 128.
- CRS: (valor − 64) × 36 / 64 semitonos; FINE: (valor − 64) × 100 / 64 cents.
- CUT: 20 × 2^(10 × valor / 512) Hz, limitado a 20 kHz.
- ENV: valor / 128 × 8 octavas. No se presupone que 64 sea cero de una cantidad bipolar.
- ADSR temporal: 0.001 × (2^(13 × valor / 128) − 1) segundos, dentro de los límites del control. Sustain: valor / 128.
- LFO libre: 0.02 × 2000^(valor / 128) Hz. Los tres archivos tienen SYNC apagado; sus velocidades se traducen como frecuencia libre.
- Drive: valor / 128 × 36 dB; TONE: valor / 128.
- Formas, destinos, tipos de filtro y conmutadores conservan sus índices.

Para igualar el timbre original hace falta comparar renders de las mismas notas, duración y niveles con Wasp. El ajuste posterior debe corregir estas curvas y el modelo DSP, sin perder los valores originales del informe. No se afirma identidad de audio.

## Repetir la conversión

Desde `Project`, ejecutar `node Tools/convert-wasp-presets.cjs "ruta/kaza wasp.fst" "ruta/kaza y vilra wasp.fst" "ruta/tremendo wasp.fst"`. Después compilar y ejecutar las pruebas. `StingPluginQA` exporta los `.stingpreset` mediante la misma serialización JUCE que usa el plugin y verifica su recarga.

Los archivos de origen pertenecen a sus titulares. La conversión se ha realizado a petición del usuario para su plugin; no se incluyen los `.fst` originales ni se cambian sus créditos de autoría.
