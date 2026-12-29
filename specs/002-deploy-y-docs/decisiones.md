# 002 Deploy y docs: decisiones

## 1a y 2a (Ivan vía CoS, 2026-10-23 01:55 ART)

Deploys automáticos apagados (`git.deploymentEnabled: false`) y Node `^22.18.0`. Tiene que mergearse antes de importar el repo. Fuente: issue #17. PR #19.

## Plan y forma de deploy (issues #13 y #20, guía en main)

Hobby, sin tarjeta, sin add-ons pagos, uso personal. El deploy lo hace Ivan. La guía mergeada es el PR #16 (`82b8e1b`). El issue #20 recomienda el nombre `riometrics`; el README y OPERATIONS muestran ese nombre y https://riometrics.vercel.app. No hay en #20 un comentario con la hora del click.

## Docs del alcance sin base (issue #21)

Nada nuevo que decidir: documenta el alcance del 22/10, Hobby, y la limpieza del 28/10. `CLAUDE.md` es una línea, `@AGENTS.md`. PR #34. El body pide `Closes #21` y `Closes #13`.

## Hosting a $0

Sigue en `AGENTS.md` y en OPERATIONS: cuenta personal `ivancapurro`, Hobby, sin tarjeta. No es una decisión nueva de esta spec.

## Deploy del 21/12/2026 (Ivan)

Ivan pidió por chat los dos deploys a producción de `177e1a2`: el de `riometrics-server` a las 21:31 ART, con el PR #165, y el de `riometrics` a las 21:45 ART, que además llevó el #164. Los hizo un agente con el conector de Vercel. Antes se corrió en Neon `server/db/roles/0002_prefectura_ingest_fill_levels.sql`.

Ese OK vale para ese commit. No cambia la regla: cada deploy a producción necesita el suyo.

## riometrics.info es producción y la dirección de Vercel es dev (Ivan, 21/12/2026 23:32 ART)

Textual, en el chat, después de comprar el dominio: «usemos el de vercel como dev y este como prod» y «agregemos eso en los mds asi queda la info». A las 23:20 había dicho «no va a ser riometrics.ar», así que ese dominio, que #20 y #21 daban por propio, queda descartado.

Sin issue. PR #173.

Ivan no eligió estos puntos: los propone el PR.

1. **Dev es una rama descartable, `dev`,** que se lleva al commit a probar. Lo que se ve en dev es el mismo SHA que después se aprueba.
2. **Dev se publica a mano,** como producción. Sigue la decisión 1a.
3. **Dev queda detrás del login de Vercel,** que ya está prendido en el proyecto para todo lo que no es producción.

## 30 días de redirección antes de dev (Ivan, 21/12/2026 23:42 ART)

Textual, en la tarea: «Redirigir 30 días». La otra opción era pasar la dirección de Vercel a dev enseguida, y quien la tuviera guardada iba a ver el login de Vercel en vez de la altura. Es 307 y no 308 porque la dirección se vuelve a usar.

La redirección arrancó el 22/12/2026 a las 11:11 ART, después de que el redeploy diario leyó bien `riometrics.info`. Va en una regla de ruteo del proyecto y no en el dominio, porque el conector de Vercel no edita esa opción. Termina el 21/01/2027.

## Merge y deploy del PR #173 (Ivan, 21/12/2026 23:46 ART)

Textual: «mandale», a mergear `cd73844` y publicar `web` y `server` cuando abriera riometrics.info. El merge es `9f87d9e`. Los dos deploys salieron esa noche.

## Prueba antes de publicar (Ivan, 22/12/2026 12:55 ART)

Ivan preguntó cómo se pasaba del merge a producción y pidió, textual: «Deberíamos construir un flujo para eso antes de mergear el PR», por el PR #178. Hasta ahí se mergeaba a `main` y se publicaba directo. Se le propusieron cuatro pasos: PR con CI y CodeRabbit, copia de prueba de la rama en un link aparte, un solo OK para ese commit, y merge con deploy y revisión, volviendo a la versión anterior si algo falla. El server quedaba afuera de la prueba hasta separarle los datos. Contestó «Ok, hagamos eso».

Sin issue. PR #180.

Ivan no eligió estos puntos: los propone el PR.

1. **La rama se pone al día con `main` antes de la prueba,** si `main` cambió `web/`. Después del merge se compara `web/` con el commit aprobado. Así lo publicado es lo que Ivan miró.
2. **El link es el del deployment y no el de la rama,** que cambia con cada commit.
3. **Dev pasa a ser la dirección fija de la misma prueba** desde el 21/01/2027. No suma un paso.
4. **Hay dos formas de volver atrás,** porque después de un Instant Rollback los deploys nuevos no llegan al dominio, y porque el redeploy diario puede dejar como anterior un deployment del mismo commit.
