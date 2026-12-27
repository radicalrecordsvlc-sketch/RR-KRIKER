# RADICAL KRICKER en FL Studio — 0.1.4

Ahora el nombre de producto, nombre comunicado al host, carpeta del VST3, binario interno, ejecutable, instalador y rótulos son RADICAL KRICKER. Hasta 0.1.3 la carpeta VST3 seguía llamándose RADICAL STING.vst3. Esa ruta técnica ya se cambia en esta entrega.

## Actualizar la lista de plugins

1. Cierra FL Studio y ejecuta el instalador 0.1.4.
2. Abre FL Studio y entra en **Options → Manage plugins**.
3. Activa **Verify plugins** y **Rescan previously verified plugins**.
4. Pulsa **Find installed plugins**. Después busca **RADICAL KRICKER** para crear una instancia nueva.

El instalador coloca RADICAL KRICKER.vst3 en la carpeta VST3 y guarda las versiones anteriores de Sting/Kricker fuera de esa carpeta, en `C:\Program Files\Common Files\Radical Records VST3 Backups`. No las borra. Esto evita que el escaneo normal encuentre dos copias con los mismos identificadores.

## Si un canal guardado sigue diciendo Sting

El nombre del instrumento, el nombre de un canal de un proyecto y el nombre de un favorito no son lo mismo. Un canal o favorito antiguo puede conservar su etiqueta aunque el instrumento ya comunique RADICAL KRICKER.

Para un canal antiguo, abre su menú contextual y selecciona **Rename / color** para escribir RADICAL KRICKER. También puede utilizarse F2 con el canal/enfoque adecuado. No hace falta sustituir el instrumento ni borrar sus notas para cambiar esa etiqueta.

Si cargas un favorito llamado Sting desde la base de datos, ese favorito también puede conservar su nombre. Usa la entrada nueva detectada por el Plugin Manager y guárdala como favorito con el nombre actualizado. Esta entrega no modifica automáticamente la base de datos ni los proyectos del usuario.

## Proyectos anteriores

Se mantienen los identificadores VST3 de componente/controlador, los parámetros y el formato de estado. El motor y los presets son los de 0.1.2. La ruta del archivo cambia, por lo que un host que haya guardado la ruta antigua puede necesitar volver a localizar el instrumento tras el escaneo. No se afirma una migración automática en todos los proyectos/hosts; la copia anterior queda respaldada para recuperación.

Fuentes oficiales: [instalación y reescaneo de plugins](https://www.image-line.com/fl-studio-learning-content/fl-studio-online-manual/html/basics_externalplugins.htm), [opciones del canal y cambio de nombre](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/chansettings.htm).
