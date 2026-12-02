# 011 Prefectura

Estado: la línea aparte está en main (#31, #78). #110, #111 y #112 están aprobados y no se arrancan mientras siga el stop.

## Por qué

Una segunda fuente cuando el INA se atrasa (story 8). Después Ivan pidió que, si Prefectura es más nueva, pase a ser el dato principal, con su tendencia y, más adelante, un historial propio.

## Lo que está en main

`riometrics-server` en gru1 expone `/api/prefectura` y `/api/prefectura/stations`. La web muestra la línea en las ciudades con estación y no la muestra donde no hay. Si falla, `Prefectura: sin dato`, sin romper al INA. Si tiene más de 34 h, `Prefectura: dato viejo (DD/MM)`. El color y el estado salen solo del INA. La altura de Prefectura es informativa.

Eso es P-8.1 tal como lo recomendó PO en #31: si el INA no responde, Prefectura no pasa a ser la altura grande. #78 (Ivan, 11/11/2026 19:31 ART) extiende la línea a todas las ciudades con estación, no solo Paso de la Patria. El proyecto no se llama `riometrics-api`: es `server/` / `riometrics-server`. El deploy a producción de ese proyecto lo documenta OPERATIONS (OK de Ivan el 13/11/2026, commit `2bed71c`).

El alcance de #110/#111/#112 sigue igual; #118 corrige el parser de fechas de Prefectura en `server/`.

## #118, meses en inglés en el parser de Prefectura

Aprobado por Ivan (01/12/2026 23:49 ART, vía Tech Lead) e implementado en este PR.

Criterios:

1. El parser acepta las abreviaturas de mes en mayúsculas tanto en español (`ENE`..`DIC`) como en inglés (`JAN`, `APR`, `AUG`, `DEC`, más las 8 coincidentes).
2. El formato de salida y el offset ART (`-03:00`) no cambian.
3. Meses desconocidos, minúsculas y fechas de calendario inválidas siguen siendo rechazados con `PrefecturaParseError`.

## #110, aprobado y sin implementar

Ivan, 28/11/2026 21:19 ART, aprobó los criterios de PO. Esto cambia P-8.1 cuando se implemente. Hasta entonces main sigue como arriba. El stop sigue: no arrancar hasta que Ivan lo diga y elija la herramienta.

Criterios:

1. Gana la lectura más nueva. Si hay menos de 3 h de diferencia, gana el INA.
2. Debajo del nivel se ven la fuente y la hora, por ejemplo «Prefectura Naval · 28/11 12:00» o «INA · 28/11 08:00».
3. Ejemplo del issue: Prefectura 6,55 a las 12:00 e INA 6,45 a las 08:00 muestran «6,55 · ALERTA · Prefectura Naval 12:00». El gráfico no cambia.
4. Si Prefectura dice «S/E», no responde o no valida, se usa el INA, sin aviso extra. Nunca 0 ni un valor inventado.
5. La línea aparte de Prefectura solo aparece cuando el principal es el INA.
6. Si no hay dato de ninguna, se mantiene el comportamiento actual.

No entra: el gráfico diario (sigue solo INA), el historial, puertos nuevos y Telegram.

## #111, aprobado y sin implementar

Misma fecha y mismo stop. Depende de #110. Cuando el bloque principal es de Prefectura, se muestra su tendencia, por ejemplo «Crece 0,11 m en 12 h». Nunca CRECE o BAJA a secas. Solo en ese caso. Si la variación no es un número válido, no hay tendencia y el resto sigue. No hay dos flechas que se contradigan con la tendencia del INA. La variación de 7 días y la de ayer siguen saliendo del INA.

## #112, diseño aprobado y sin implementar

Ivan eligió el 28/11 a las 20:44 ART guardar y mostrar el historial de Prefectura cada pocas horas, aunque PO recomendaba no hacerlo por ahora. El 29/11/2026 00:21 ART aprobó el diseño de Architect: «OK al diseño de #112 de Architect (Neon Free, ingesta cada 2 h, gráfico aparte)».

El diseño del comentario de Architect (28/11/2026), que ese OK cubre:

1. Neon Free, una tabla, menos de 30k filas por año, retención 12 meses, poda en el mismo job, vista de los últimos 7 o 30 días. No Blob.
2. Vercel Schedules (beta) en `riometrics-server` (gru1), cada 2 h, función privada. Unas 360 corridas por mes contra un tope de 5.000. Plan B: 12 crons legacy con `CRON_SECRET`.
3. Clave única `(estacion_id, leido_en)`, `ON CONFLICT DO NOTHING`. Se descartan S/E, no numéricos, fuera de rango, horas futuras y estaciones fuera del catálogo.
4. Gráfico aparte, nunca en el mismo eje que el INA. Título «Prefectura Naval, lecturas puntuales». Sin interpolar. Si Neon falla, «sin historial» y la página sigue con el INA.
5. $0: Neon Free sin medio de pago. Dos roles (escritura y solo lectura). Las variables las carga Ivan, solo en Production.

El ADR en `docs/adr/` se escribe cuando se levante el stop, en un PR solo de docs. Los criterios del body seguían marcados como borrador a confirmar; el OK cita Neon Free, la ingesta cada 2 h y el gráfico aparte, no una lista nueva de criterios.

Criterios que el issue dejó en borrador:

1. Cada lectura nueva se guarda una sola vez.
2. «S/E» o inválidas no se guardan.
3. La vista distingue Prefectura del INA, con fuente y horas reales.
4. Si se llega a un tope gratis, se corta y no se cobra.
5. Si falla la fuente o el almacenamiento, la página sigue con el INA.

## Preguntas abiertas

- #110 y #111 no tienen más detalle que los criterios de arriba. No hay GO de Architect escrito para el cambio de P-8.1.
- #112: el comentario de aprobación dice que el ADR espera al fin del stop. Los criterios numerados del issue no fueron reescritos después del OK; no está dicho si «7 o 30 días» de vista queda en 7, en 30, o en los dos.
- El body de #31 todavía nombra `riometrics-api`. El repo lo resolvió como `riometrics-server`. No hay una frase de Ivan en el issue que renombre el proyecto; lo hace el código y OPERATIONS.
