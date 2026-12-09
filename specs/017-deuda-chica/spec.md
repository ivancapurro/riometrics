# 017 Deuda chica post-MVP

Estado: issue #77 cerrado. PR #80.

## Por qué

Ivan, el 11/11/2026 19:31 ART, dejó esta deuda fuera del cierre del MVP para no mezclarla con ese corte.

## Ítems del issue

- Un test hardcodea `desde 1966` (`peaksTitle`).
- Una lista de picos vacía renderizaría `desde undefined`.
- `PrefecturaRegionError` no se usa en `server/`.
- OPTIONS en `/api/prefectura` responde 405 (decidir si es aceptable).
- El copy de dato viejo de más de 34 h, en la revisión de #75, solo estaba testeado a nivel unitario.
- El test de timeout de UI usa 25 ms.

El comentario del 12/11/2026 00:53 ART suma deuda de #79 (merge `2989edd`): `parsePrefecturaReading` exportado y solo usado en tests; el parser HTML de estaciones sin tope de filas; tests finos de `/api/prefectura/stations` (OPTIONS, los dos orígenes de producción, y un body que pasa el tope).

## Criterios de aceptación

El issue no trae criterios numerados aparte de esa lista. El cierre es el PR #80.

## Preguntas abiertas

Este spec no relee el código para marcar cada ítem como resuelto o no. El issue está cerrado por el PR #80 y no dice, ítem por ítem, cuál se arregló y cuál se aceptó (en particular el OPTIONS 405, que el issue deja como «decidir»).
