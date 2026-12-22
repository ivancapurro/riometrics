# 019 Mapa de estaciones del INA

Estado: aprobado y en implementación (PR del issue #113). La tarea está `todo` (Ivan levantó el stop de desarrollo el 01/12/2026 23:49 ART y aprobó el mapa base el 02/12/2026 00:28 ART).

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
2. Al tocar un punto se ven nombre, altura, hora de la lectura e «INA» (o «Prefectura Naval» en la ciudad de la página cuando su lectura actual sale de ahí, desde el 21/12/2026).
3. Si el mapa no carga, la página sigue y debajo queda la lista en texto. Un punto sin dato es gris y dice «Sin dato», nunca 0.
4. Al pie: «Datos: INA. No es una alerta oficial. Ubicaciones aproximadas.» con un link al INA.
5. A 360 px el mapa se lee sin zoom.

## Arquitectura implementada

- **Mapa base**: OpenFreeMap (instancia pública) con MapLibre GL, estilo Positron (`https://tiles.openfreemap.org/styles/positron`), cargado en diferido al entrar en el viewport mediante `IntersectionObserver` e `import()` dinámico. Atribución visible: «OpenFreeMap © OpenMapTiles Data from OpenStreetMap» más «Datos: INA (CC BY 4.0)».
- **CSP (`web/vercel.json`)**: `https://tiles.openfreemap.org` en `connect-src` e `img-src 'self' https://tiles.openfreemap.org`, más `worker-src blob:`.
- **Proxy en `riometrics-server`**: `GET /api/ina/stations` consulta al INA (`estaciones?tabla=alturas_prefe&format=geojson` y `observaciones` de los últimos 7 días en una sola llamada) con timeout de 8 s, tope de 2 MiB, validación de allowlist (10 estaciones), bounding box y umbrales/lecturas. Responde JSON cacheado (`Cache-Control: public, s-maxage=3600`). Si solo falla `observaciones`, devuelve `200` con `latest: null` por estación.
- **Fallback y lista**: debajo del mapa se renderiza siempre la lista plana en texto en el orden de la allowlist (Paraná luego Paraguay), sin entrada en `MobileNav`. Si `levels` es `null` con lectura vigente, usa tono normal y la leyenda `sin niveles de referencia`. Si no hay lectura, muestra `Sin dato` (nunca `0`).

## Fuera de alcance

Visor embebido del INA. Proveedor pago. Agregar las estaciones del mapa que no están en `CITIES` al selector de ciudades. Reemplazar la spec 006: #26 sigue con su propio alcance no aprobado.

## Preguntas abiertas

Ninguna abierta para #113: mapa base aprobado (02/12/2026 00:28 ART), issue `Ready` (01/12/2026 23:49 ART) y las 10 estaciones son solo del mapa (no entran en `CITIES`).
