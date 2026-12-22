# 004 Gráfico: decisiones

## Default de 30 días

El issue #24 lo deja como valor provisorio (P-1.1, PO recomienda 30). No hay una línea «Ivan aprobó P-1.1 el …». El PR #109 (mergeado) dice que el default sigue en 30.

## «7 días» (owner, sin fecha en el PR)

El body del PR #109 dice: «No hay issue de GitHub para este cambio (pedido aprobado por el owner en el agente).» No copia una fecha. Merge `195c7c4` el 2026-11-28.

## #36

Issue cerrado. Lo entregó el PR #39. El issue no trae una decisión de Ivan aparte del acuerdo con PO sobre las dos mejoras.

## Última lectura de Prefectura en «Altura y tendencia» (Ivan, 2026-12-21)

Cuando Prefectura Naval tiene una lectura más reciente que la última del INA (usando la misma regla `selectPrimarySource` y el mismo ancla `readingAnchor` que el encabezado principal), el gráfico «Altura y tendencia» incorpora esa lectura como último punto y actualiza el resumen (`máximo`/`mínimo`) para que el encabezado y el gráfico muestren la misma altura actual. La línea de fuente agrega `última lectura: Prefectura Naval Argentina` únicamente cuando ese punto queda incluido en el período graficado.

Actualización (Ivan, 21/12/2026 21:49 ART, «que todo tome del mismo lugar»): el gráfico ya no elige por su cuenta. Recibe la lectura principal de la página, la misma que usan los demás paneles, y la suma como último punto si la serie del INA todavía no la tiene.
