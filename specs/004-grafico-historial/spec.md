# 004 Gráfico del historial

Estado: en main. Issues #24 y #36 cerrados. El período de 7 días entró por el PR #109, sin issue.

## Por qué

Quien mira el río quiere ver si sigue subiendo. Es la story 1 de PO (issue #24).

## Alcance

Gráfico de la serie de la ciudad, con períodos y las líneas de alerta y evacuación cuando la ciudad tiene niveles. Al tocar un punto se ven fecha y altura. Debajo, máximo y mínimo del período, también para lector de pantalla.

#36 suma pocas marcas en metros enteros en el eje Y, margen para que el máximo y el mínimo no toquen el borde, y corrige las flechas del slider que estaban invertidas.

El PR #109 agrega el botón «7 días» antes de «30 días». El pedido al INA sigue siendo de 365 días, una vez, y el recorte es en el cliente. El default sigue en 30. Esos 7 días son hoy y los 6 anteriores en calendario ART. El eje no sigue hacia el pronóstico.

## Fuera de alcance

Otras estaciones como serie principal (spec 013), otros años (spec 008), Prefectura en este gráfico (spec 011), descargar los datos. #109 no cambia el tope de 30 días del día pasado ni la lluvia.

## Criterios de aceptación

De #24:

1. Por defecto se ven 30 días (P-1.1, valor provisorio del issue), con líneas de alerta y evacuación rotuladas cuando hay niveles.
2. Al elegir otro período, el gráfico y el resumen se recalculan.
3. Si falta un día, la línea no une los dos lados ni inventa un valor.
4. Si todo el período está debajo de 6,50 m, las líneas de nivel siguen visibles (el eje llega hasta 7,00 m) en Paso de la Patria.
5. Un punto en 6,50 m dice alerta y uno en 7,00 m dice evacuación (bordes inclusivos).
6. Si hoy es dato viejo (el issue dice más de 34 h; ver la pregunta de la spec 001), el último punto es la última lectura real, sin inventar un punto de hoy.
7. Si falla el historial pero la lectura principal cargó, el gráfico muestra error y Reintentar, y la altura de arriba no cambia.

De #36: en 320 px el eje muestra entre 3 y 5 valores en metros enteros que no pisan líneas ni puntos; el punto más alto y el más bajo se ven enteros.

De #109: existe el botón «7 días»; 30, 90 y 365 no cambian su ventana; el default sigue en 30.

## Preguntas abiertas

- P-1.1 quedó en el issue como valor provisorio (PO recomienda 30 días) «hasta el merge». No hay un OK de Ivan con fecha dentro de #24. El PR #109 dice que el default sigue en 30.
- El PR #109 dice que «7 días» lo aprobó el owner en el agente. El body no trae fecha ni un issue.
