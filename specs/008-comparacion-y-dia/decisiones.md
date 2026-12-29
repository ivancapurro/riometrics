# 008 Comparación y día elegido: decisiones

## Post-MVP del titular (Ivan, 11/11/2026 19:31 ART)

#76: el titular con la altura del día queda post-MVP y no entra en el cierre del MVP. El TL;DR figuraba pendiente en el issue. Después se cerró; el PR #82 es «Titular con la altura del día elegido (#76)». El issue no pega el texto del OK del TL;DR.

## Congeló el alcance (Ivan, 12/11/2026 00:38 ART)

#84 lo cita: no trabajar el pendiente de la nav hasta que Ivan lo priorice.

## Lo volvió a tomar (Ivan, 19/11/2026 01:21 ART)

El comentario de Tech Lead del 19/11 dice que Ivan incluyó #84 en ese lote a la 01:21 ART, y que el PR de la nav usa `Refs #84` porque los 8 tests siguen en otro PR. El plan de implementación de ese comentario (archivos y tests) es de Tech Lead, no una decisión de producto nueva.

Los dos PRs se mergearon el 09/12/2026: el #100 (`cb2680a`), la nav, y el #143 (`f395839`), los 8 tests, que cierra el issue.

## Día pasado más claro (Ivan, 17/11/2026)

#91 registra el pedido. El issue nació en Paused y pedía no implementarlo hasta `Ready`. Está cerrado; el PR #93 lo referencia. No hay en el body una segunda fecha de «pasó a Ready».

## La altura actual sale de un solo lugar (Ivan, 21/12/2026 21:49 ART)

Pedido directo de Ivan, sin issue: vio 8,61 m (Prefectura) en la altura principal y 8,58 m (INA) en «Hoy contra otros años» y en la barra de 2026. Textual: «que todo tome del mismo lugar», «asi es consistente».

- La fila de hoy y la barra de 2026 usan la lectura principal de la página (regla de #110 en la spec 011), venga del INA o de Prefectura. La fuente al pie y la barra lo dicen cuando es de Prefectura. Reemplaza lo que el PR #162 había dejado solo con el INA.
- Los años históricos y los días pasados siguen en el INA, que es el único que los tiene.
- Si el INA no responde y hay lectura de Prefectura, la fila de hoy la muestra y los años dicen «Sin dato del INA». Ajusta el criterio 8 de #28.
- Elegir hoy en el calendario vuelve a la lectura actual, igual que la flecha «día siguiente». Antes mostraba la lectura de la mañana del INA.
- Lo mismo vale para el gráfico (spec 004) y la ciudad de la página en el mapa (spec 019).

## Calendario más cómodo en el celular (Ivan, 21/12/2026 21:57 ART)

Pedido directo de Ivan, sin issue: eligió «Abrir el PR» con las mejoras de la revisión con Modern Web Guidance (detalle en `specs/018-paginas-ciudad-llm/decisiones.md`). A 360 px el calendario medía 190 px, y cada día, 22 px de ancho. Ahora mide 294 px, y cada día, 37 px.

## Picos anuales en cada ciudad (Ivan, 29/12/2026 02:43 ART)

Pedido directo de Ivan, sin issue, con una captura de los picos de Paso de la Patria. Textual: «quiero ver esto por cada ciudad when possible». Reemplaza el «solo Paso de la Patria» de #28.

Lo que sigue lo decidió Claude al implementarlo, para que Ivan lo revise en el PR #192:

- Va la sección entera: también «Hoy contra otros años».
- Las reglas de `spec.md`, «Picos anuales por ciudad». El límite de 40 días es el que deja a Paso de la Patria igual que antes: marca 1956 y 1987, y no 1957, que tiene 37 días sin lectura.
- La regla de 1 m saca 10 lecturas que serían el pico de su año, y 8 de ellas entrarían entre las 10 más altas de su ciudad. Por ejemplo, Goya el 28/03/2017: 3,60 m, 6,59 m y 3,52 m en lecturas seguidas. No cambia ningún año de Paso de la Patria.
- Los 70 años cerrados de Paso de la Patria (1956 a 2025) dan la misma altura y la misma fecha que antes.
- Los números #1 a #10 siguen en orden de año.

## Pendiente del OK de Ivan: día entero y límite de 20 m (29/12/2026)

No está aprobado. Son dos problemas que ya estaban en el sitio y que Claude encontró al hacer el PR #192. El coordinador del proyecto, que también es Claude, decidió sumarlos al mismo PR porque se pueden sacar antes de mergear.

- «Hoy contra otros años» mira el día entero de cada año, no solo las 00:00. En Paso de la Patria, 1983, 1992 y 1998 dejan de decir `sin dato`.
- El límite de una altura válida sube de 15 a 20 m en la web y en el servidor. Santo Tomé llegó a 16,33 m el 22/11/2023, y con el límite anterior la página no mostraba esa lectura.
- Quedan como estaban: el historial de Prefectura (15 m, por la tabla de la base) y los puertos de «Aguas arriba» (60 m).

## P-5.1 y P-5.2

Sin OK fechado de Ivan en #28. P-5.2 (fila «sin dato») es lo que el README describe hoy. P-5.1 (10 picos) no.
