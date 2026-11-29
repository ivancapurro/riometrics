# 005 Pronóstico del INA

Estado: el issue #25 está cerrado. El README de main describe un comportamiento más amplio que el texto original del issue.

## Por qué

Quien mira Paso de la Patria quiere el pronóstico de las próximas semanas, sabiendo que es el de Corrientes y no el de Paso (story 2, issue #25).

## Alcance que pedía #25

Pronóstico del INA para Corrientes (estación 19): puntos con banda inferior, media y superior, y fecha de emisión. Siempre la corrida de `forecast_date` más nuevo. Link al reporte diario, sin parsear el texto. Niveles de referencia de Corrientes: alerta 6,50 m y evacuación 7,00 m.

No se inventa un pronóstico de Paso de la Patria ni se suma o resta la diferencia entre puertos. No entra Barranqueras en ese issue.

## Lo que dice el README de main

La tendencia del INA es de 14 días para el Paraná de Corrientes a Rosario y de 8 días para Formosa. Sale del pronóstico de la estación. Paso de la Patria usa la de Corrientes. El río Uruguay no tiene tendencia: el INA no la publica. El rótulo aclara cuando la tendencia es de otra escala (PR #55, sin issue propio).

## Criterios de aceptación del issue #25

1. Si hay varias corridas, se usa la de `forecast_date` más nuevo y se muestra esa fecha de emisión.
2. El rótulo de que es Corrientes y no Paso de la Patria está junto al título, visible sin tocar, también en 320 px.
3. Sobre el gráfico se distingue de las lecturas reales y no se une con esa línea.
4. Al tocar un punto con banda se ve la fecha y los tres valores.
5. P-2.1, valor provisorio del issue, opción (a) de PO: si pasaron más de 8 días desde la emisión, aviso «Pronóstico viejo»; se oculta cuando todas las fechas ya pasaron.
6. El aviso de dato viejo de 34 h no aplica al pronóstico.

## Preguntas abiertas

- P-2.1 no tiene un OK de Ivan con fecha dentro del issue. El README habla de 14 días (Paraná) y 8 (Formosa), no del aviso a los 8 días para Corrientes. No hay una decisión fechada que diga cuál de los dos textos manda.
- No está en el issue la decisión de mostrar tendencia también en las otras ciudades del catálogo. El comportamiento vigente está descrito en el README.
