# 011 Prefectura: decisiones

## P-8.1 vigente en main

El issue #31 deja la pregunta: si el INA no responde, ¿la altura grande pasa a ser Prefectura? PO recomienda que no. No hay en #31 un comentario «Ivan eligió (a)». El README y `docs/architecture.md` describen ese comportamiento como el actual: el estado sale del INA y Prefectura es una línea aparte. #110, cuando se implemente, lo reemplaza.

## Todas las ciudades con estación (Ivan, 11/11/2026 19:31 ART)

Issue #78. PR #79. Forma parte del cierre del MVP. La API necesita el OK de Architect; el issue lo dice como pendiente en ese momento. No hay otro comentario con el GO. El cambio está mergeado.

## Deploy del server (Ivan, 13/11/2026)

OPERATIONS: proyecto creado por Ivan el 11/11/2026; producción con su OK el 13/11/2026, commit `2bed71c`.

## Dato principal y tendencia de Prefectura (Ivan, aprobado 28/11/2026 21:19 ART; arranque 01/12/2026 21:38 ART; implementado 01/12/2026)

#110 y #111 implementados juntos en un solo PR por indicación de Ivan (01/12/2026 21:38 ART), reemplazando P-8.1. Elección previa de Ivan el 28/11 a las 20:44 ART y aprobación de criterios el 28/11/2026 21:19 ART. Cuando Prefectura es principal y tiene más de 34 h, se reutiliza el copy existente de `Dato viejo` (`formatStaleWarning`) sin agregar texto nuevo.

## Historial (Ivan, 29/11/2026 00:21 ART)

Textual en #112: «OK al diseño de #112 de Architect (Neon Free, ingesta cada 2 h, gráfico aparte)». El diseño está en el comentario del 28/11 (https://github.com/ivancapurro/riometrics/issues/112#issuecomment-7248064155). El comentario de las 00:21 ART (https://github.com/ivancapurro/riometrics/issues/112#issuecomment-7250004596) lo deja en Backlog por el stop y dice que el ADR se escribe al retomar.

PO había recomendado no guardar el historial por ahora. Ivan igual lo aprobó.

## Meses en inglés en el parser de Prefectura (Ivan, 01/12/2026 23:49 ART)

Issue #118. Aprobado por Ivan vía Tech Lead el 01/12/2026 23:49 ART: aceptar las abreviaturas de mes en inglés (`JAN`, `APR`, `AUG`, `DEC` además de las 8 coincidentes) junto con las abreviaturas en español en el parser de Prefectura (`PREFECTURA_MONTH_MAP`), manteniendo el formato en mayúsculas y el offset `-03:00`.

## Ventana del historial (PO y Tech Lead, 02/12/2026 00:40 ART)

Cierra la pregunta abierta de `spec.md` sobre «7 o 30 días». El gráfico «Prefectura Naval, lecturas puntuales» tiene selector de 7 y 30 días, con 7 días por defecto: se lee bien en 360 px y aprovecha los 30 días que guarda Neon. Si la ventana elegida tiene menos de 2 lecturas (por ejemplo, recién hecho el deploy), se muestra un aviso corto en lugar del gráfico, sin tocar el gráfico del INA. El aviso de dato viejo (más de 34 h) reutiliza el copy existente `Prefectura: dato viejo`. Implementación arrancada con el OK de Ivan del 01/12/2026 23:49 ART.
