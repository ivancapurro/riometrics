# 019 Mapa de estaciones del INA

Estado: aprobado por Ivan y sin arrancar. Issue #113. El stop de desarrollo sigue. La tarea está `blocked`.

## Por qué

Ivan pidió el 28/11/2026 a las 20:43 ART sumar el mapa de lugares del INA, si es legal y sin pagar. PO lo plantea como la vista de los puertos de aguas arriba (spec 006), no como el visor embebido del INA.

## Licencia y atribución

El relevamiento de Tech Lead del 28/11 (solo lectura) está en el issue: el INA publica un visor con OpenStreetMap y Esri, un WMS sin fee declarado, y GeoJSON de estaciones sin token. Los términos de argentina.gob.ar hablan de CC BY 4.0 para los contenidos del Administrador. El issue dice que no está claro que eso cubra `alerta.ina.gob.ar`.

La decisión de Ivan cierra ese punto para poder avanzar: licencia CC BY 4.0 y atribución «Datos: INA».

No se usa `tile.openstreetmap.org` en producción sin cumplir su política. No se usa Esri World Imagery.

## Alcance aprobado (PO, Ivan, 28/11/2026 21:20 ART)

Estaciones: Posadas, Ituzaingó, Itatí, Paso de la Patria, Corrientes, Barranqueras, Bella Vista y Goya. En el río Paraguay: Formosa y Pilcomayo.

Va debajo del bloque principal y del gráfico. Título «Cómo viene el río arriba». La ciudad actual va resaltada.

No entra embeber el visor del INA ni un mapa base pago.

## Criterios de aceptación aprobados esa misma hora

1. Cada punto usa el color de sus propios umbrales del INA: normal, alerta o evacuación, y gris si el dato está atrasado.
2. Al tocar un punto se ven nombre, altura, hora de la lectura e «INA».
3. Si el mapa no carga, la página sigue y debajo queda la lista en texto. Un punto sin dato es gris y dice «Sin dato», nunca 0.
4. Al pie: «Datos: INA. No es una alerta oficial. Ubicaciones aproximadas.» con un link al INA.
5. A 360 px el mapa se lee sin zoom.

## Propuesta técnica que todavía no es un OK de Ivan

Comentario de Architect del 28/11/2026, con acuerdo de Tech Lead, sin código (https://github.com/ivancapurro/riometrics/issues/113#issuecomment-7248070598):

- Mapa base: OpenFreeMap (instancia pública) con MapLibre GL, estilo Positron. Sin API key. Atribución «OpenFreeMap © OpenMapTiles Data from OpenStreetMap», que MapLibre agrega, más «Datos: INA (CC BY 4.0)».
- CSP: `tiles.openfreemap.org` en `connect-src` e `img-src`, y `worker-src blob:`.
- Si OpenFreeMap se cae, el mapa queda sin fondo y la lista sigue. La salida nombrada es autohostear un PMTiles recortado a Argentina. No hay SLA.
- Los datos del INA salen por un proxy en `riometrics-server`, con caché de horas, tope de tamaño y validación. El navegador no habla directo con el INA.
- Tech Lead pide cargar MapLibre en diferido, cuando el mapa entra en pantalla, y sumar eso como criterio al pasar a Ready.

Ese comentario dice que no quedan preguntas técnicas y que pasa a Ready cuando Ivan levante el stop y elija la herramienta. El banner del issue, escrito como estado, sigue diciendo que antes de Ready falta elegir el mapa base con Architect. Las dos frases están en el issue. No hay una tercera, de Ivan, que diga «OK a OpenFreeMap».

## Fuera de alcance

Implementar mientras el stop siga. Visor embebido. Proveedor pago. Reemplazar la spec 006: el mapa sería su vista, y #26 sigue con su propio alcance no aprobado.

## Preguntas abiertas

- El mapa base gratuito. Hay que conservar la decisión pendiente: el body pide elegirla con Architect antes de Ready, y el comentario de Architect propone OpenFreeMap sin un OK de Ivan fechado sobre esa elección.
- El banner del issue y el comentario no dicen lo mismo sobre si ya está Ready. No se resuelve acá. El Project manda el estado, y el stop impide arrancar igual.
- No está escrito si Pilcomayo y el resto de las estaciones que no están en `CITIES` se leen solo para el mapa o también pasan al catálogo. El alcance las nombra en el mapa, no en el selector.
