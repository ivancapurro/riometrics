# 005 Pronóstico del INA

Estado: en main. El issue #25 está cerrado. Lo que hay en main es más amplio que el texto original del issue.

## Por qué

Quien mira Paso de la Patria quiere el pronóstico de las próximas semanas, sabiendo que es el de Corrientes y no el de Paso (story 2, issue #25).

## Alcance que pedía #25

Pronóstico del INA para Corrientes (estación 19): puntos con banda inferior, media y superior, y fecha de emisión. Siempre la corrida de `forecast_date` más nuevo. Link al reporte diario, sin parsear el texto. Niveles de referencia de Corrientes: alerta 6,50 m y evacuación 7,00 m.

No se inventa un pronóstico de Paso de la Patria ni se suma o resta la diferencia entre puertos. No entra Barranqueras en ese issue.

## Lo que está en main

La tendencia del INA es de 14 días para el Paraná de Corrientes a Rosario y de 8 días para Formosa. Sale del pronóstico de la estación. Paso de la Patria usa la de Corrientes. El río Uruguay no tiene tendencia: el INA no la publica. El rótulo aclara cuando la tendencia es de otra escala (PR #55, sin issue propio).

La tarjeta se llama «Tendencia del INA (Inst. Nacional del Agua)». Si pasaron más de 8 días desde la emisión, avisa «Tendencia vieja: el INA no publicó una nueva desde el …». Si todas las fechas ya pasaron, dice «No hay una tendencia vigente del INA para esta ciudad». Las fechas, los rangos y el valor medio aparecen solo en esta tarjeta; en el gráfico de la spec 004 queda la banda, sin texto (#139, PR #140). En la computadora la tarjeta ocupa todo el ancho, debajo de los dos gráficos, con las fechas en dos columnas (PR #175, spec 004).

## Criterios de aceptación del issue #25

1. Si hay varias corridas, se usa la de `forecast_date` más nuevo y se muestra esa fecha de emisión.
2. El rótulo de que es Corrientes y no Paso de la Patria está junto al título, visible sin tocar, también en 320 px.
3. Sobre el gráfico se distingue de las lecturas reales y no se une con esa línea.
4. Al tocar un punto con banda se ve la fecha y los tres valores.
5. P-2.1, valor provisorio del issue, opción (a) de PO: si pasaron más de 8 días desde la emisión, aviso «Pronóstico viejo»; se oculta cuando todas las fechas ya pasaron.
6. El aviso de dato viejo de 34 h no aplica al pronóstico.

## Preguntas abiertas

- P-2.1 no tiene un OK de Ivan con fecha dentro del issue. El código la cumple: `FORECAST_STALE_AFTER_DAYS` es 8. No choca con los 14 y 8 días del README, que son el alcance de la tendencia y no su antigüedad.
- No está en el issue la decisión de mostrar tendencia también en las otras ciudades del catálogo. El comportamiento vigente está descrito en el README.
