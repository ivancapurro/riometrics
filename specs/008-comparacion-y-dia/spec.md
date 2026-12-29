# 008 Comparación con otros años y día elegido

Estado: en main. #28, #76, #84 y #91 cerrados. Las 13 ciudades, PR #192.

## Por qué

Dimensionar la crecida contra otros años (story 5, #28) y dejar claro cuando se está viendo un día pasado (#76, #91, #84).

## Alcance en main

En cada ciudad con picos anuales (hoy, las 13), en su página y en el selector de la portada: «Hoy contra otros años» compara con la misma fecha de 1983, 1992, 1998, 2014 y 2023. Si ese año no tiene la fecha, la fila dice `sin dato`. El ranking de picos anuales sale de la serie del INA de esa ciudad, con las reglas de «Picos anuales por ciudad». 2026 figura `en curso`. Un año incompleto agrega `año incompleto: el pico real pudo ser mayor`; en Paso de la Patria son 1956 y 1987. La nota del cero de la escala se ve siempre. La fila de hoy y la barra de 2026 usan la lectura principal de la página, del INA o de Prefectura, y nombran a Prefectura cuando sale de ahí (Ivan, 21/12/2026). Si hoy no hay lectura nueva, compara la última y lo dice. Si el INA no responde, el ranking sigue y la fila de hoy muestra la lectura de Prefectura o, si tampoco hay, dice `Sin dato del INA`.

El día elegido cambia el titular (#76, PR #82) y el título de la comparación a «El DD/MM contra otros años» (#83, seguido de #91 para que la card y el gráfico también se lean como día pasado). La nav móvil usa el mismo título (#84).

El calendario de «Altura de un día» ocupa el ancho de su tarjeta, y los botones de mes miden 44 px (21/12/2026). Al abrirlo, el foco entra en el calendario; con Escape o «Ver altura» vuelve al botón. Para un lector de pantalla, el botón dice «Altura de un día» y la fecha elegida.

## Picos anuales por ciudad (Ivan, 29/12/2026)

Las reglas están en `web/scripts/annual-peaks-catalog.mjs` y son las mismas para todas las ciudades:

1. **Qué ciudad entra.** La que tiene al menos 10 años cerrados sin huecos largos en su serie del INA. La que no llega no muestra la sección ni sus dos links en el menú. Hoy entran las 13.
2. **Año incompleto.** Tiene más de 40 días seguidos sin lectura.
3. **Lectura aislada.** Está más de 1 m por encima de la última lectura del día anterior y de la primera del siguiente (días con dato, a 3 días como mucho). No cuenta como pico: parece un error de carga. No se borra: queda en `annual-peaks.json`, y si su altura entraba entre las 10, la página dice cuál es y por qué no cuenta.
4. **Años sin ninguna lectura.** No se completan. La página dice cuáles faltan.
5. **Alturas posibles.** De −2 a 20 m, con dos decimales como mucho: el mismo límite que la lectura actual (`LEVEL_MAX_METERS`). El INA tiene 17,82 m en Concordia (16/04/1959) y 17,38 m en Santo Tomé (02/07/2014).
6. **Barras.** Llegan hasta el metro entero que sigue al pico más alto de la ciudad. En Paso de la Patria da 10 m, como antes.

El título, el año de inicio, la nota del cero de la escala y la fuente nombran a la ciudad y su serie.

## El día de cada año (pendiente del OK de Ivan, PR #192)

La fila de un año pasado mira el día entero de Argentina (UTC−3), de 00:00:00 a 23:59:59. Antes pedía el día con una sola fecha, el INA devolvía solo lo medido a las 00:00 y 1983, 1992 y 1998 salían siempre `sin dato`. Control: Paso de la Patria, 29/12/1983, 5,25 m a las 06:00. Si el día tiene varias lecturas, muestra la última, la misma regla del resto de la página (`latestReadingPerDay`). Si no tiene ninguna, sigue en `sin dato`: no toma la del día anterior ni la del siguiente.

## Criterios de #28

1. El ranking calculado de la serie 18 coincide con los controles del INA: 1983 9,54 m (21/06), 1992 8,90 m, 1998 8,69 m. Si no coinciden, no se publica.
2. Ningún texto dice «récord», «máximo histórico» ni «la mayor crecida».
3. La nota del cero de la escala está visible sin tocar.
4. 1956 y 1987 llevan «año incompleto: el pico real pudo ser mayor».
5. Sin lectura en la fecha: «sin dato», sin interpolar y sin tomar otro día (P-5.2, recomendación de PO, sin OK fechado en el issue).
6. Si hoy no hay lectura, se compara la última lectura real con la misma fecha de esa lectura, y se dice.
7. Si la altura de hoy supera un pico, se muestra 2026 «en curso», sin decir «récord» ni «superó».
8. Si falla el INA, el ranking fijo sigue y la fila de hoy dice «Sin dato del INA». Desde el 21/12/2026, solo si tampoco hay lectura de Prefectura (`decisiones.md`).

P-5.1 (cuántos picos) lo recomienda PO en 10, y el código muestra 10 (`ANNUAL_PEAK_RANK_COUNT`). No hay OK de Ivan en el issue.

## Criterios de #91 (cerrado, PR #93)

Pedido de Ivan el 17/11/2026 (America/Buenos_Aires): al elegir un día pasado tiene que notarse de un vistazo en la card grande y en el gráfico, y tiene que ser fácil volver a hoy. Sin cambiar datos, APIs ni lo ya mergeado en #82. #84 queda aparte.

## Criterios de #84 (cerrado, PRs #100 y #143)

1. Con un día pasado distinto de hoy ART, la nav móvil dice «El DD/MM contra otros años», igual que el `h2`.
2. Hoy, o sin día pasado, la nav sigue en «Hoy contra otros años».
3. Los 8 tests extra de Tester para #83 (Volver a hoy, 31/12, 29/02, madrugada ART, unit tests del heading y del loader) van en un PR solo de tests. Es el PR #143.
4. El comentario de Tech Lead del 19/11 parte el trabajo: el PR de la nav usa `Refs #84` y no agrega esos 8 tests. «Volver a hoy» y el cambio de ciudad tienen que volver la etiqueta a «Hoy contra otros años». Otras ciudades no muestran el ítem (cambió el 29/12/2026: lo muestra toda ciudad con picos anuales).

## Fuera de alcance

El dataset de Copernicus en pantalla, cifras de la prensa, y decir que una crecida fue «la mayor».

## Preguntas abiertas

- Los dos arreglos del 29/12/2026 (el día entero y el límite de 20 m) no tienen todavía el OK de Ivan (`decisiones.md`).
- El historial de Prefectura sigue guardando hasta 15 m: lo exige la tabla de la base (`CHECK (height_m <= 15)`). Subirlo es una migración en Neon y necesita el OK de Ivan.
- Si una lectura aislada cae en 1983, 1992, 1998, 2014 o 2023, la fila de «Hoy contra otros años» muestra el valor del INA tal cual. Pasa, por ejemplo, el 27/06 en Concepción del Uruguay (2014: 9,10 m). Falta decidir si se avisa ahí también.
- P-5.1 no tiene OK de Ivan en el issue.
