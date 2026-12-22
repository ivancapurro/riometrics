# 011 Prefectura

Estado: en main. La línea aparte es #31 y #78; la lectura principal y su tendencia, #110 y #111 (01/12/2026), que reemplazan P-8.1; los meses en inglés, #118; el historial, #112 (02/12/2026). Después lo ajustaron los PRs #140, #151, #156, #162, #165 y #175.

## Por qué

Una segunda fuente cuando el INA se atrasa (story 8). Después Ivan pidió que, si Prefectura es más nueva, pase a ser el dato principal, con su tendencia y, más adelante, un historial propio.

## Lo que está en main

`riometrics-server` en gru1 expone `/api/prefectura` y `/api/prefectura/stations` (con `variation_m` y `period_h` aditivos por estación para #111). La web selecciona la lectura principal entre INA y Prefectura (#110): si Prefectura es al menos 3 h más nueva que el INA (o el INA no tiene lectura), Prefectura pasa a ser el dato principal, con su estado, su línea de fuente y su tendencia (#111); si la diferencia es menor a 3 h o Prefectura falla / dice «S/E» / no valida, gana el INA y se muestra la línea aparte de Prefectura (`Prefectura: …`, `Prefectura: sin dato` o `Prefectura: dato viejo (DD/MM)`).

Esto reemplaza P-8.1 (que en #31 dejaba a Prefectura solo como línea informativa). #78 (Ivan, 11/11/2026 19:31 ART) había extendido la línea a todas las ciudades con estación, no solo Paso de la Patria. El proyecto no se llama `riometrics-api`: es `server/` / `riometrics-server`. El deploy a producción de ese proyecto lo documenta OPERATIONS (OK de Ivan el 13/11/2026, commit `2bed71c`).

`/api/prefectura/stations` trae además el campo `gauges`: altura, estado, variación y hora de los puertos de la tira «Aguas arriba» (spec 006). Las 13 ciudades no cambian por eso.

Las respuestas públicas de `riometrics-server` van con `Access-Control-Allow-Origin: *` y sin `Vary` (PR #165). Son datos públicos, sin credenciales. Con `Vary: Origin`, un `Origin` nuevo saltaba la caché y llegaba a Prefectura o a Neon.

## #118, meses en inglés en el parser de Prefectura

Aprobado por Ivan (01/12/2026 23:49 ART, vía Tech Lead) e implementado en este PR.

Criterios:

1. El parser acepta las abreviaturas de mes en mayúsculas tanto en español (`ENE`..`DIC`) como en inglés (`JAN`, `APR`, `AUG`, `DEC`, más las 8 coincidentes).
2. El formato de salida y el offset ART (`-03:00`) no cambian.
3. Meses desconocidos, minúsculas y fechas de calendario inválidas siguen siendo rechazados con `PrefecturaParseError`.

## #110, implementado (01/12/2026)

Ivan aprobó los criterios de PO el 28/11/2026 21:19 ART y autorizó arrancar #110 y #111 juntos en un solo PR el 01/12/2026 21:38 ART. Reemplaza P-8.1.

Criterios:

1. Gana la lectura más nueva. Si hay menos de 3 h de diferencia, gana el INA (con 3 h o más de ventaja gana Prefectura).
2. Debajo del nivel se ven la fuente y la hora, por ejemplo «Prefectura Naval · 28/11 12:00» o «INA · 28/11 08:00».
3. Ejemplo del issue: Prefectura 6,55 a las 12:00 e INA 6,45 a las 08:00 muestran 6,55 m, estado ALERTA y línea de fuente «Prefectura Naval · 28/11 12:00 (ART)». En #110 el gráfico no cambia; desde el PR #162 esa lectura es también su último punto (spec 004).
4. Si Prefectura dice «S/E», no responde o no valida, se usa el INA, sin aviso extra. Nunca 0 ni un valor inventado.
5. La línea aparte de Prefectura solo aparece cuando el principal es el INA.
6. Si no hay dato de ninguna, se mantiene el comportamiento actual.

No entraba en #110: el gráfico diario, el historial, puertos nuevos y Telegram.

## #111, implementado (01/12/2026)

Misma aprobación (28/11/2026 21:19 ART) y arranque junto con #110 (01/12/2026 21:38 ART). Cuando el bloque principal es de Prefectura, se muestra su tendencia, por ejemplo «Crece 0,11 m en 12 h», «Baja 0,05 m en 2 h» o «Sin cambios en 2 h». Nunca CRECE o BAJA a secas. Solo en ese caso. Si la variación o el período faltan o no son válidos, no hay tendencia y el resto sigue. No hay flechas ni íconos que se contradigan con la tendencia del INA. La variación de ayer / hasta 7 días sigue saliendo del INA. `/api/prefectura/stations` expone `variation_m` y `period_h` (`number | null`) por estación de forma aditiva y retrocompatible.

## #112, implementado (02/12/2026)

Ivan eligió el 28/11 a las 20:44 ART guardar y mostrar el historial de Prefectura cada pocas horas, aunque PO recomendaba no hacerlo por ahora. El 29/11/2026 00:21 ART aprobó el diseño de Architect: «OK al diseño de #112 de Architect (Neon Free, ingesta cada 2 h, gráfico aparte)».

El diseño del comentario de Architect (28/11/2026), que ese OK cubre:

1. Neon Free, una tabla, menos de 30k filas por año, retención 12 meses, poda en el mismo job, vista de los últimos 7 o 30 días. No Blob.
2. Vercel Schedules (beta) en `riometrics-server` (gru1), cada 2 h, función privada. Unas 360 corridas por mes contra un tope de 5.000. Plan B: 12 crons legacy con `CRON_SECRET`.
3. Clave única `(estacion_id, leido_en)`, `ON CONFLICT DO NOTHING` (cambiado en el PR #165, ver abajo). Se descartan S/E, no numéricos, fuera de rango, horas futuras y estaciones fuera del catálogo.
4. Gráfico aparte, nunca en el mismo eje que el INA. La única excepción es la última lectura, que entra en el gráfico del INA (PR #162, spec 004). Título «Prefectura Naval, lecturas puntuales». Sin interpolar. Si Neon falla, «Sin historial de Prefectura por ahora.» y la página sigue con el INA.
5. $0: Neon Free sin medio de pago. Dos roles (escritura y solo lectura). Las variables las carga Ivan, solo en Production.

El ADR es `docs/adr/0001-prefectura-history.md` (PR #119, 02/12/2026). Los criterios del body seguían marcados como borrador a confirmar; el OK cita Neon Free, la ingesta cada 2 h y el gráfico aparte, no una lista nueva de criterios.

Ventana de la vista (PO y Tech Lead, 02/12/2026 00:40 ART): selector de 7 y 30 días, 7 por defecto. Con menos de 2 lecturas en la ventana, aviso corto «Todavía hay pocas lecturas de Prefectura para graficar.» en lugar del gráfico; el gráfico del INA no cambia. Detalle en `decisiones.md`.

Implementación: tabla `prefectura_readings` en Neon (migración `server/db/migrations/0001_prefectura_readings.sql`, permisos `server/db/roles/0001_prefectura_grants.sql`), ingesta privada cada 2 h con Vercel Schedules (`api/prefectura/ingest`), `GET /api/prefectura/history?station=<slug>&days=<7|30>` y el gráfico aparte. La migración y las variables `PREFECTURA_DB_WRITE_URL` / `PREFECTURA_DB_READ_URL` (solo Production) son pasos manuales de Ivan antes del deploy.

Completar niveles (PR #165, 21/12/2026): una lectura que entró primero como «anterior» no trae niveles. Cuando la misma lectura vuelve a llegar, la ingesta completa la variación, el estado y los niveles que estaban vacíos. La altura y la hora no se pisan. Necesita el permiso de `server/db/roles/0002_prefectura_ingest_fill_levels.sql`, que se corrió en producción el 21/12/2026. La ingesta también rechaza con 400 un pedido que no venga de Vercel Schedules.

Cómo se ve el gráfico:

- El eje va de la primera a la última lectura, no de toda la ventana elegida. Así los puntos no quedan amontonados cuando hay pocos días guardados (PR #140).
- Si la primera lectura es posterior al inicio de la ventana, dice «Hay datos solo desde el DD/MM» (PR #151).
- Una fecha del eje sale solo si no pisa a la de al lado (PR #151).
- Un hueco de más de 6 h entre lecturas corta la línea.
- En la computadora crece hasta donde termina «Altura y tendencia», que está al lado. Nunca mide menos de 260 px. En el teléfono, el alto sale del ancho, como siempre (PR #175, spec 004).

Criterios que el issue dejó en borrador:

1. Cada lectura nueva se guarda una sola vez. Volver a recibirla solo completa campos vacíos.
2. «S/E» o inválidas no se guardan.
3. La vista distingue Prefectura del INA, con fuente y horas reales.
4. Si se llega a un tope gratis, se corta y no se cobra.
5. Si falla la fuente o el almacenamiento, la página sigue con el INA.

## Preguntas abiertas

- El body de #31 todavía nombra `riometrics-api`. El repo lo resolvió como `riometrics-server`. No hay una frase de Ivan en el issue que renombre el proyecto; lo hace el código y OPERATIONS.
