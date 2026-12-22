# 019 Mapa de estaciones: decisiones

## Avanzar, con esta licencia (Ivan, 28/11/2026 21:20 ART)

El banner del issue #113: aprobado, sin arrancar. Se avanza con la licencia CC BY 4.0 y la atribución «Datos: INA». El alcance y los criterios de aceptación de PO de esa misma hora también están aprobados. El stop sigue. Arranca cuando Ivan diga que se retoma y elija la herramienta.

El pedido original es de las 20:43 ART del mismo día: sumar el mapa si es legal y sin pagar.

## Mapa base y paso a Ready (Ivan, 01/12/2026 23:49 ART y 02/12/2026 00:28 ART)

- **01/12/2026 23:49 ART**: Ivan aprueba el pase a `Ready` del issue #113. Las 10 estaciones pertenecen solo al mapa (no se agregan a `CITIES`).
- **02/12/2026 00:28 ART**: Ivan aprueba **OpenFreeMap (instancia pública) + MapLibre GL, estilo Positron**, cargado en diferido (`IntersectionObserver` + `import()` dinámico), con proxy en `riometrics-server` (`GET /api/ina/stations`).
- **02/12/2026 (cierre de puntos de implementación)**: `levels: null` con lectura vigente usa tono normal y `UPSTREAM_NO_LEVELS_TEXT`; sin entrada en `MobileNav`; lista plana en el orden de la allowlist.

## La ciudad de la página usa la lectura actual (Ivan, 21/12/2026 21:49 ART)

Pedido directo de Ivan, sin issue: «que todo tome del mismo lugar». La estación de la ciudad que se está viendo muestra la misma lectura que la altura principal, del INA o de Prefectura. Si es de Prefectura, el pie agrega «{ciudad}: Prefectura Naval Argentina.» y el globo del punto dice «Prefectura Naval» en lugar de «INA». Las otras estaciones siguen con el INA. La flecha de tendencia sigue siendo la del INA. Detalle en `specs/008-comparacion-y-dia/decisiones.md`.

## El mapa no traba el scroll (Ivan, 21/12/2026 21:57 ART)

Pedido directo de Ivan, sin issue: eligió «Abrir el PR» con las mejoras de la revisión con Modern Web Guidance (detalle en `specs/018-paginas-ciudad-llm/decisiones.md`). Al bajar por la página con un dedo sobre el mapa, se movía el mapa y no la página.

## Costo

$0. Sin `tile.openstreetmap.org` en producción fuera de su política, y sin Esri World Imagery. Eso lo dice el relevamiento del issue, no una decisión aparte.

## Selección en las dos direcciones (diciembre de 2026)

Issue #128, PR #129, merge `ff96378` el 03/12/2026. El issue dice que sale de revisar producción y no cita un pedido de Ivan.

## Flechas de tendencia y leyenda (Ivan, 03/12/2026 22:43 ART)

Issue #133, que cita el pedido de Ivan vía Eng Manager. PR #136, merge `9ea1613` el 04/12/2026. El issue pedía no mostrar ícono cuando falta la lectura anterior; el PR muestra `--` y lo suma a la leyenda.
