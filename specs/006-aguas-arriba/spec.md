# 006 Aguas arriba

Estado: en main hay dos cosas. La tira «Aguas arriba», con puertos de Prefectura, en las 13 ciudades (PRs #148, #152, #154 y #156). Y la tarjeta «Río arriba», con una sola escala del INA (PR #44, ajustada en #149, #151 y #153). Lo que pedía el issue #26 se hizo solo en parte: ver más abajo.

## Por qué

En una crecida importa qué pasa río arriba. El issue #26 pidió una tira para Paso de la Patria. El PR #44 entregó la escala más cercana sobre el mismo río. En diciembre Ivan pidió ver lo que viene hacia la ciudad, y salió una tira distinta de la del issue.

## La tira «Aguas arriba»

Va una sola vez, debajo del título «Altura del río en …» y arriba de la altura. Es la primera entrada del menú de secciones. La bajada dice «De más lejos hacia acá» y la fuente, «Prefectura Naval Argentina».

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

## La tarjeta «Río arriba»

Va debajo del gráfico «Altura y tendencia». Es la escala del INA más cercana sobre el mismo río: Itatí para Paso de la Patria, Paso de la Patria para Corrientes y Barranqueras, y así. El título la nombra, por ejemplo «Río arriba: Itatí».

Muestra altura, fecha, el cambio contra la lectura anterior (con las reglas de #15), una flecha y el estado con los niveles de esa escala. Sin niveles: `sin niveles de referencia`. Con más de 40 h (el umbral de la spec 001): `Dato viejo (DD/MM)`. Si el INA no responde, `Sin dato del INA para …` y el resto de la página no cambia. Una nota dice que lo de río arriba llega después y que no hay un dato oficial de cuánto tarda.

Formosa y Santo Tomé no tienen tarjeta. Itatí (serie 17) no está en `CITIES`; sus niveles, 6,80 m y 7,50 m, salen de `estaciones`.

El PR #155 está abierto y la saca. Mientras no se mergee, la tarjeta sigue.

## Criterios de aceptación de la tira

1. Los puertos y el orden son los de la tabla.
2. Un puerto que Prefectura no trae no se muestra. Si no trae ninguno, la tira no aparece y el resto de la página no cambia.
3. Un puerto sin altura válida se ve igual, sin altura. Nunca 0 ni un valor inventado.
4. Una altura de hasta 60 m es válida: Iguazú y Salto Grande pasan los 15 m de las ciudades.
5. En el teléfono van dos columnas, de izquierda a derecha y después hacia abajo. A 320 px, una.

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
- El PR #155, que saca la tarjeta «Río arriba», cita un pedido de Ivan del 14/12/2026 01:38. ¿Se mergea?
