# 006 Aguas arriba

Estado: la tarjeta de una sola escala está en main (PR #44, `Refs #26`, no cierra el issue). La tira de 7 puertos del issue #26 está abierta y no se trabaja.

## Por qué

En una crecida importa qué pasa río arriba. El issue #26 pide la tira completa. El PR #44 entregó solo la escala más cercana sobre el mismo río.

## Lo que está en main (PR #44 y README)

Tarjeta «Río arriba» debajo de la altura. Itatí para Paso de la Patria, Paso de la Patria para Corrientes y Barranqueras, y así. Muestra altura, fecha, variación de 24 h y estado con los niveles de esa escala. Sin niveles: `sin niveles de referencia`. Con más de 34 h: `Dato viejo (DD/MM)`. Si el INA no responde, `Sin dato del INA para …` y el resto de la página no cambia. Formosa y Santo Tomé no tienen tarjeta. Itatí (serie 17) no está en `CITIES`; sus niveles 6,80 m y 7,50 m salen de `estaciones`.

## Lo que pide #26 y no está hecho

Tira «Aguas arriba» en Paso de la Patria con 7 filas, de río arriba a río abajo: Puerto Iguazú (altura, serie 9), Andresito (caudal, serie 857), Yacyretá entrada y salida (caudal, series 936 y 937), Posadas (altura, serie 14), Ita Ibaté (altura, serie 16) e Itatí (altura, serie 17). Cada una con valor, «Lectura del DD/MM», tendencia y estado.

## Criterios de aceptación de la tira (siguen en el issue, no vigentes para implementar)

1. Esas 7 filas, en ese orden.
2. Bordes de alerta y evacuación inclusivos, con los niveles de `estaciones?tabla=alturas_prefe` de cada puerto, nunca los de Paso de la Patria.
3. Caudal sin niveles: «sin niveles de referencia». El caudal va en `m³/s` con punto de miles y no se compara con metros.
4. Más de 34 h en una fila: «Dato viejo (DD/MM)» solo en esa fila.
5. La tendencia reutiliza la de #15. Base de más de 7 días, o sin base: no hay tendencia.
6. Pedidos independientes. Si falla una estación, solo esa dice «Sin dato del INA». Si falla todo, la tira dice «No se pudieron leer los puertos de aguas arriba.» con Reintentar, y la altura de Paso no cambia.
7. El tiempo de llegada es orientativo, sin fecha exacta y sin convertir la subida a centímetros en destino. P-3.1 opción (a), no aprobada: el número de 5 a 7 días (Copernicus Argentina, crecidas 2014 y 2023) solo en Puerto Iguazú; el resto, una frase general.

## Fuera de alcance explícito

El comentario del 18/11/2026 23:13 ART saca de alcance P-3.1 (a) y reemplazar la tarjeta «Río arriba». Esas dos cosas no están aprobadas.

## Preguntas abiertas

- ¿Ivan confirma en algún momento P-3.1 (a) y los textos marcados «(propuesto)»? Hoy el comentario dice que no están aprobados.
- El issue quedó para después de #33 («reactivar después de #33», 18/11/2026 23:13 ART). #33 sigue abierto. El stop de desarrollo de los issues del 28/11 también frena esto: no arrancar hasta que Ivan lo diga.
