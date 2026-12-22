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
