# 006 Aguas arriba: decisiones

## Tarjeta de una escala (PR #44)

Mergeado el 2026-11-04. El body dice `Refs #26` y describe la tarjeta de la escala más cercana. No es la tira de 7 puertos y no cierra el issue. No cita una frase de Ivan con fecha.

## Pausa y reactivación acotada (Ivan, 18/11/2026 23:13 ART)

El 13/11/2026 el issue #26 quedó fuera por el plan de cierre de Ivan del 10/11 20:32. El 18/11, textual en el issue: «#26: reactivar después de #33». Fuera de alcance: P-3.1 (a) y reemplazar «Río arriba» (no aprobados).

## Tira con puertos de Prefectura (Ivan, diciembre de 2026)

Ninguno de estos PRs tiene issue. La fuente es el body de cada uno.

- **#148** (merge `2c7a4d4`, 13/12): «Pedido directo de Ivan», sin fecha. La tira nace dentro del gráfico, con alturas de Prefectura y para las 13 ciudades. No sigue la lista de #26.
- **#149** (merge `de5ea4c`, 13/12): «Pedido directo de Ivan», sin fecha. Suma flecha y gráfico a la tarjeta «Río arriba» y muda la tira ahí.
- **#151** (merge `f49e6a3`, 13/12): «Propuesta aprobada por Ivan», sin fecha. La tarjeta pasa debajo de «Altura y tendencia».
- **#152** (merge `250f3fc`, 13/12): la tira queda arriba de la altura, una sola vez. El body no dice quién lo aprobó.
- **#153** (merge `7b341d4`, 14/12): Ivan aprobó la opción A el 14/12/2026 00:14. Sale el gráfico de la tarjeta «Río arriba».
- **#154** (merge `a88b3ba`, 14/12): pedido de Ivan el 14/12/2026 00:45. Dos columnas en el teléfono.
- **#156** (merge `170d9a6`, 16/12): pedido directo de Ivan el 15/12/2026, sin hora. Cada puerto muestra su altura.

## Sacar la tarjeta «Río arriba» (Ivan, 21/12/2026 22:05 ART)

Textual, en el chat: «dejemos los chips y saquemosla». Los chips son la tira «Aguas arriba», que queda como está. Lo hace el PR #169. Sin issue.

El motivo: la tarjeta repetía un puerto de la tira, pero con el INA en vez de Prefectura.

Sumar a los chips el estado de alerta o evacuación se propuso el mismo día y no está aprobado.

Ivan ya lo había pedido el 14/12/2026 01:38, según el body del PR #155. Ese PR no se mergeó: además movía «Altura de un día», y eso no entra en el #169. El #169 lo reemplaza.

## La altura primero en el teléfono (Ivan, 21/12/2026 22:11 y 22:12 ART)

Textual, en el chat: «siento que tengo que bajar mucho para ver la altura que es lo que importa o achicamos los chips o algo pero tenemos que corregir». Y después: «Podemos dejar los chips, ¿no? Pero que sean más chicos, que no ocupen todo ese espacio en la pantalla, pero que conserven la misma información.» Lo hace el PR #170. Sin issue.

Los chips más chicos y con los mismos datos los pidió Ivan. Que vayan debajo de la altura es una propuesta nuestra: se le dijo en el chat y se aprueba con el merge.

Se descartó una fila que se desliza de costado: esconde puertos fuera de la pantalla. La computadora queda como estaba, porque el pedido fue por el teléfono.

## El río Paraguay (Ivan, 29/12/2026 00:52 ART)

Textual, en el chat: «Nos faltó sumar la altura del río Paraguay. El río Paraguay funciona como tranquera del río Paraná en Paso de la Patria, Isla del Cerrito, en Corrientes también. Tenemos que tener en cuenta eso. Sumémoslo al informe.» Lo hace el PR #191. Sin issue.

Son propuestas nuestras, que se aprueban con el merge: los cuatro puertos, que el grupo vaya aparte y solo en esas dos ciudades, los dos campos nuevos de `consultar_aguas_arriba` (spec 020) y que la página no diga qué río frena al otro. Sobre lo último: en la crecida de diciembre de 2026 la prensa describe el efecto al revés, con el Paraná frenando al Paraguay ([Diario Norte, 23/12/2026](https://www.diarionorte.com/338788-el-parana-podria-frenar-su-ascenso-hacia-navidad-pero-preocupa-la-creciente-del-paraguay)).

## Lo que no está decidido

Lo que falta de #26 y P-3.1. Ver `Preguntas abiertas` en `spec.md`.
