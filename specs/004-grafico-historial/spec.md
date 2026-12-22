# 004 Gráfico del historial

Estado: en main. Issues #24 y #36 cerrados. El período de 7 días entró por el PR #109, sin issue. El último punto de Prefectura, por el PR #162, sin issue. El lugar de las tarjetas en la computadora, por el PR #175, sin issue.

## Por qué

Quien mira el río quiere ver si sigue subiendo. Es la story 1 de PO (issue #24).

## Alcance

Gráfico de la serie de la ciudad, con períodos y las líneas de alerta y evacuación cuando la ciudad tiene niveles. Al tocar un punto se ven fecha y altura. Debajo, máximo y mínimo del período, también para lector de pantalla.

#36 suma pocas marcas en metros enteros en el eje Y, margen para que el máximo y el mínimo no toquen el borde, y corrige las flechas del slider que estaban invertidas.

El PR #109 agrega el botón «7 días» antes de «30 días». El pedido al INA sigue siendo de 365 días, una vez, y el recorte es en el cliente. El default sigue en 30. Esos 7 días son hoy y los 6 anteriores en calendario ART. Con 7 días, las marcas del eje van del primer día a hoy y no siguen hacia el pronóstico.

La tendencia del INA se dibuja como banda sobre este gráfico y se puede ocultar con «Ocultar tendencia». El texto con sus fechas y valores va solo en la tarjeta de la tendencia (spec 005): el recuadro «En este período» tiene nada más que el máximo y el mínimo (#139, PR #140).

Cuando Prefectura tiene una lectura más nueva que la del INA, según la regla de #110, esa lectura es el último punto del gráfico y cuenta para el máximo y el mínimo. La línea de fuente la nombra solo si ese punto entra en el período elegido (PR #162).

En la computadora (desde 64 rem), el gráfico va a la derecha. A su izquierda van «Altura de un día» y el gráfico de Prefectura (spec 011), y las dos columnas terminan a la misma altura. La tarjeta de la tendencia (spec 005) va abajo, a todo el ancho. En el teléfono, el orden es: gráfico, «Altura de un día», Prefectura y tendencia (PR #175).

## Fuera de alcance

Otras estaciones como serie principal (spec 013), otros años (spec 008), el historial de Prefectura en este gráfico (va aparte, spec 011; acá entra solo su última lectura), descargar los datos. #109 no cambia el tope de 30 días del día pasado ni la lluvia.

## Criterios de aceptación

De #24:

1. Por defecto se ven 30 días (P-1.1, valor provisorio del issue), con líneas de alerta y evacuación rotuladas cuando hay niveles.
2. Al elegir otro período, el gráfico y el resumen se recalculan.
3. Si falta un día, la línea no une los dos lados ni inventa un valor.
4. Si todo el período está debajo de 6,50 m, las líneas de nivel siguen visibles (el eje llega hasta 7,00 m) en Paso de la Patria.
5. Un punto en 6,50 m dice alerta y uno en 7,00 m dice evacuación (bordes inclusivos).
6. Si hoy es dato viejo (el issue dice más de 34 h; ver la pregunta de la spec 001), el último punto es la última lectura real, sin inventar un punto de hoy. Desde el PR #162 esa lectura puede ser de Prefectura.
7. Si falla el historial pero la lectura principal cargó, el gráfico muestra error y Reintentar, y la altura de arriba no cambia.

De #36: en 320 px el eje muestra entre 3 y 5 valores en metros enteros que no pisan líneas ni puntos; el punto más alto y el más bajo se ven enteros. Desde el 21/12/2026, los números de los ejes miden 14 px y los rótulos de los niveles, 13 px (antes 12 y 11).

De #109: existe el botón «7 días»; 30, 90 y 365 no cambian su ventana; el default sigue en 30.

Del PR #175: desde 64 rem no queda un espacio vacío debajo de ninguna de las dos columnas, en las 13 ciudades y también mientras una tarjeta carga o da error.

## Preguntas abiertas

- P-1.1 quedó en el issue como valor provisorio (PO recomienda 30 días) «hasta el merge». No hay un OK de Ivan con fecha dentro de #24. El PR #109 dice que el default sigue en 30.
- El PR #109 dice que «7 días» lo aprobó el owner en el agente. El body no trae fecha ni un issue.
