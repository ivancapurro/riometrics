# 006 Aguas arriba

Estado: hecha la tira «Aguas arriba», con puertos de Prefectura, en las 13 ciudades (PRs #148, #152, #154, #156 y #170). Paso de la Patria y Corrientes suman el grupo «Río Paraguay» (PR #191). La tarjeta «Río arriba», con una sola escala del INA (PR #44), salió en el PR #169. Lo que pedía el issue #26 se hizo solo en parte: ver más abajo.

## Por qué

En una crecida importa qué pasa río arriba. El issue #26 pidió una tira para Paso de la Patria. El PR #44 entregó la escala más cercana sobre el mismo río. En diciembre Ivan pidió ver lo que viene hacia la ciudad, y salió una tira distinta de la del issue.

## La tira «Aguas arriba»

Va una sola vez. En el teléfono, justo debajo de la tarjeta de la altura: la altura es lo primero que se ve al abrir la página. En la computadora (desde 64 rem) sigue arriba de la altura, en una fila. En el HTML va después de la altura en los dos casos; no tiene nada para tocar, así que el orden del teclado no cambia. En el menú de secciones es la segunda entrada, después de «Lectura actual». La bajada dice «De más lejos hacia acá» y la fuente, «Prefectura Naval Argentina».

Cada puerto muestra nombre, altura, una flecha con su texto (`sube`, `baja` o `quieto`), la variación y la hora de la lectura. La flecha sale del estado que publica Prefectura. Los puertos van del más lejano al más cercano:

| Ciudad | Puertos |
|---|---|
| Paso de la Patria | Andresito, Iguazú, Posadas, Ituzaingó, Itá Ibaté, Itatí |
| Corrientes | los de Paso de la Patria, más Paso de la Patria |
| Barranqueras | Andresito, Iguazú, Itatí, Paso de la Patria, Corrientes |
| Goya | Andresito, Iguazú, Corrientes, Empedrado, Bella Vista |
| Paraná | Andresito, Iguazú, Goya, La Paz, Hernandarias |
| Santa Fe | Andresito, Iguazú, La Paz, Hernandarias, Paraná |
| Rosario | Andresito, Iguazú, Paraná, Diamante, San Lorenzo |
| Formosa | Pilcomayo, Bouvier |
| Santo Tomé | El Soberbio, San Javier, Garruchos |
| Paso de los Libres | Santo Tomé, Alvear, Yapeyú |
| Concordia | Paso de los Libres, Federación, Salto Grande |
| Concepción del Uruguay | Concordia, Colón |
| Gualeguaychú | Concordia, Concepción del Uruguay |

Los datos vienen en el campo `gauges` de `/api/prefectura/stations`, el mismo pedido de la spec 011. No hay un pedido al INA para la tira.

## El grupo «Río Paraguay»

Solo en Paso de la Patria y Corrientes, al lado de la confluencia. Va dentro de la tira, debajo de los puertos del Paraná, con su propio título y la bajada «Se junta con el Paraná en la Isla del Cerrito». Usa los mismos chips y los mismos datos de Prefectura. Los puertos van en el sentido del río, hasta la desembocadura: Formosa, Puerto Bermejo (en Prefectura, «BERMEJO»), Las Palmas e Isla del Cerrito.

Va aparte porque el Paraguay no está aguas arriba de Paso de la Patria: se junta con el Paraná un poco más abajo. Con los dos ríos altos, cada altura depende también del otro río. La página muestra las alturas y dónde se juntan, y no dice cuál frena a cuál: eso cambia con cada crecida y no sale de estos datos.

## La tarjeta «Río arriba» (sacada)

Mostraba debajo del gráfico la escala del INA más cercana sobre el mismo río. La sacó el PR #169 porque repetía, desde otra fuente, un puerto que la tira ya muestra, y las dos alturas podían no coincidir. Con ella se fueron su entrada en el menú de secciones, su pedido al INA y el campo `upstream` de `CITIES`.

La tira no dice si un puerto está en alerta o evacuación. Ese estado se ve en el mapa «Cómo viene el río arriba» (spec 019), con datos del INA y solo para sus 10 estaciones, todas de los ríos Paraná y Paraguay. La ciudad de Paraná y las del río Uruguay no están en el mapa.

## Criterios de aceptación de la tira

1. Los puertos y el orden son los de la tabla.
2. Un puerto que Prefectura no trae no se muestra. Si no trae ninguno, la tira no aparece y el resto de la página no cambia.
3. Un puerto sin altura válida se ve igual, sin altura. Nunca 0 ni un valor inventado.
4. Una altura de hasta 60 m es válida: Iguazú y Salto Grande pasan los 20 m de las ciudades.
5. En el teléfono van dos columnas, de izquierda a derecha y después hacia abajo. A 320 px, una. Cada puerto ocupa dos renglones: nombre y altura; flecha, variación y hora. Si no entra, el texto baja de renglón y no se corta.
6. En un teléfono de 360 × 640 la altura se ve sin bajar, y la tira, aunque llegue tarde, no la mueve.
7. Ninguna ciudad muestra la tarjeta «Río arriba» ni le pide al INA la serie de otra escala para mostrarla.
8. El grupo «Río Paraguay» sale solo en Paso de la Patria y Corrientes, y solo con los puertos que Prefectura trae. Si no trae ninguno, no aparece. Si la tira no aparece, el grupo tampoco.

## Lo que pedía #26 y no se hizo

El issue pedía 7 filas solo en Paso de la Patria, leídas del INA: Puerto Iguazú (altura, serie 9), Andresito (caudal, serie 857), Yacyretá entrada y salida (caudal, series 936 y 937), Posadas (altura, serie 14), Ita Ibaté (altura, serie 16) e Itatí (altura, serie 17). Contra eso, falta:

- Los caudales en `m³/s`. Andresito está, pero con su altura. Yacyretá no está, ni la entrada ni la salida.
- El estado de alerta o evacuación de cada puerto con sus propios niveles.
- «Dato viejo (DD/MM)» por puerto. La tira muestra la hora de la lectura y no avisa si es vieja.
- «Sin dato del INA» por puerto, el texto «No se pudieron leer los puertos de aguas arriba.» y su Reintentar.
- El tiempo de llegada orientativo. P-3.1 opción (a), no aprobada: de 5 a 7 días (Copernicus Argentina, crecidas 2014 y 2023) solo en Puerto Iguazú; el resto, una frase general.

## Preguntas abiertas

- ¿Lo que falta de #26 se hace o se descarta? El issue figura cerrado como completado desde el 29/11/2026 01:33 ART, sin un comentario. Se cerró 3 segundos después del merge del PR #115, cuyo body dice «does not close #26». GitHub toma esas palabras como una orden de cierre, así que todo indica que se cerró solo.
- P-3.1 (a) sigue sin aprobar (comentario del 18/11/2026 23:13 ART).
