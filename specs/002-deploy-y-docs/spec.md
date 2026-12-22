# 002 Deploy en Vercel Hobby y docs del alcance

Estado: en main. Issues #13, #17, #20 y #21 cerrados. El dominio propio y dev entran con el PR #173, sin issue.

## Por qué

Publicar la página estática en el plan gratis, con deploys manuales, y que el repo explique que no hay base de datos.

## Alcance

- Guía para Ivan en `docs/deploy-vercel.md`: Hobby, repo de la cuenta personal, Root Directory `web`, sin env vars en la página, deploy manual y solo con su OK (#13, #20).
- `web/vercel.json`: `git.deploymentEnabled: false`, sin tocar la CSP que ya estaba. `web/package.json`: `engines.node` en `^22.18.0` (#17).
- README, `CLAUDE.md` como `@AGENTS.md`, y `docs/architecture.md` describen el alcance sin base (#21).
- El primer deploy lo hace Ivan. En ese alcance, ningún agente usaba la MCP, la CLI ni la API de Vercel. Hoy un deploy a producción puede salir por CLI o API, siempre a mano y con el OK explícito de Ivan (`AGENTS.md`, OPERATIONS y `decisiones.md`). Mergear a main no despliega.

El estado operativo posterior (proyecto `riometrics-server`, cron, secretos por nombre) está en `docs/OPERATIONS.md`, no en el issue #20, que es anterior al backend.

## Producción y dev (PR #173)

- Producción es https://riometrics.info, desde `main`. Dev es https://riometrics.vercel.app, desde la rama `dev`.
- Todo lo público nombra riometrics.info: canónicos, `robots.txt`, sitemap, JSON-LD, `llms.txt`, el campo `pagina` de las consultas, el aviso de Telegram y el `User-Agent`.
- El redeploy diario lee qué commit volver a publicar en `riometrics.info`, nunca en la dirección de dev.
- Dev es un Preview de Vercel: pide login y manda `X-Robots-Tag: noindex`.
- Los dos se publican a mano. `git.deploymentEnabled` sigue en `false`.
- La dirección de Vercel pasa a dev al final, con el orden de `docs/OPERATIONS.md`.

Criterios:

1. `PRODUCTION_ALIAS` del workflow y `llms.txt` usan el mismo dominio que `SITE_ORIGIN`. Hay un test para cada uno.
2. Con `VERCEL_ENV=preview`, todas las rutas llevan `X-Robots-Tag: noindex`. En producción, ninguna.
3. Si el dominio de producción mostrara un deployment que no es de producción, el redeploy diario falla y no publica.
4. Los títulos y textos visibles de la página no cambian.

## Fuera de alcance

Código de la página, borrar Neon (eso es la spec 003), y cualquier plan pago.

## Criterios de aceptación

De #17:

- El diff toca `web/vercel.json` y `web/package.json` (y el lockfile solo si hace falta).
- La CSP queda byte a byte igual.
- Sin cambio de comportamiento ni de texto visible.

De #13 y #21:

- El README dice cómo correr `web/` y apunta a la guía.
- Las docs no presentan `src/`, `db/` ni Neon como vigentes. Si se escribieron antes de la limpieza, dicen que el código viejo se va en #22.
- Sin secretos.

De #20: Ivan elige el nombre, el plan Hobby, y cuándo apretar Deploy. El dominio propio no bloquea ese alta.

## Preguntas abiertas

- Qué ve quien tiene guardado `riometrics.vercel.app` cuando pase a dev: el login de Vercel, o antes un tiempo de redirección 307 a riometrics.info. Falta que Ivan elija.
- El issue #20 no tiene un comentario con la fecha del Deploy. El nombre que quedó escrito en el README y en OPERATIONS es `riometrics`, URL https://riometrics.vercel.app.
- OPERATIONS.md (13/11/2026) dice que `docs/deploy-vercel.md` todavía no documenta el alta de `riometrics-server`.
