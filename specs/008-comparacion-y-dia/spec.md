# 008 Comparación con otros años y día elegido

Estado: #28, #76 y #91 cerrados. #84 abierto. El PR #100 está abierto con `Refs #84` y no lo cierra.

## Por qué

Dimensionar la crecida contra otros años (story 5, #28) y dejar claro cuando se está viendo un día pasado (#76, #91, #84).

## Alcance en main

Solo Paso de la Patria, según el README: «Hoy contra otros años» compara con la misma fecha de 1983, 1992, 1998, 2014 y 2023. Si ese año no tiene la fecha, la fila dice `sin dato`. El ranking de picos anuales sale de `web/src/lib/annual-peaks.json`, desde 1956. 2026 figura `en curso`. 1956 y 1987 agregan `año incompleto: el pico real pudo ser mayor`. La nota del cero de la escala se ve siempre. La fila de hoy y la barra de 2026 usan la lectura principal de la página, del INA o de Prefectura, y nombran a Prefectura cuando sale de ahí (Ivan, 21/12/2026). Si hoy no hay lectura nueva, compara la última y lo dice. Si el INA no responde, el ranking sigue y la fila de hoy muestra la lectura de Prefectura o, si tampoco hay, dice `Sin dato del INA`.

El día elegido cambia el titular (#76, PR #82) y el título de la comparación a «El DD/MM contra otros años» (#83, seguido de #91 para que la card y el gráfico también se lean como día pasado).

## Criterios de #28

1. El ranking calculado de la serie 18 coincide con los controles del INA: 1983 9,54 m (21/06), 1992 8,90 m, 1998 8,69 m. Si no coinciden, no se publica.
2. Ningún texto dice «récord», «máximo histórico» ni «la mayor crecida».
3. La nota del cero de la escala está visible sin tocar.
4. 1956 y 1987 llevan «año incompleto: el pico real pudo ser mayor».
5. Sin lectura en la fecha: «sin dato», sin interpolar y sin tomar otro día (P-5.2, recomendación de PO, sin OK fechado en el issue).
6. Si hoy no hay lectura, se compara la última lectura real con la misma fecha de esa lectura, y se dice.
7. Si la altura de hoy supera un pico, se muestra 2026 «en curso», sin decir «récord» ni «superó».
8. Si falla el INA, el ranking fijo sigue y la fila de hoy dice «Sin dato del INA». Desde el 21/12/2026, solo si tampoco hay lectura de Prefectura (`decisiones.md`).

P-5.1 (cuántos picos) lo recomienda PO en 10. No hay OK de Ivan en el issue.

## Criterios de #91 (cerrado, PR #93)

Pedido de Ivan el 17/11/2026 (America/Buenos_Aires): al elegir un día pasado tiene que notarse de un vistazo en la card grande y en el gráfico, y tiene que ser fácil volver a hoy. Sin cambiar datos, APIs ni lo ya mergeado en #82. #84 queda aparte.

## Criterios de #84 (todavía abiertos)

1. Con un día pasado distinto de hoy ART, la nav móvil dice «El DD/MM contra otros años», igual que el `h2`.
2. Hoy, o sin día pasado, la nav sigue en «Hoy contra otros años».
3. Los 8 tests extra de Tester para #83 (Volver a hoy, 31/12, 29/02, madrugada ART, unit tests del heading y del loader) van en un PR solo de tests.
4. El comentario de Tech Lead del 19/11 parte el trabajo: el PR de la nav usa `Refs #84` y no agrega esos 8 tests. «Volver a hoy» y el cambio de ciudad tienen que volver la etiqueta a «Hoy contra otros años». Otras ciudades no muestran el ítem.

## Fuera de alcance

Datos anteriores a 1956, el dataset de Copernicus en pantalla, cifras de la prensa, y decir que una crecida fue «la mayor».

## Preguntas abiertas

- P-5.1 no tiene OK de Ivan en el issue. El README no dice que el ranking esté cortado en 10.
- #84 sigue abierto. El PR #100 no lo cierra. El stop posterior (issues del 28/11) impide seguirlo hasta que Ivan lo diga y elija la herramienta. El comentario del 19/11 01:21 ART lo había incluido en un lote; no hay un comentario posterior que lo vuelva a pausar por escrito, pero el stop de esos issues es posterior y general.
