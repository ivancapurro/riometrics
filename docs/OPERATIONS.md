# Operaciones — riometrics

> Solo nombres y ubicaciones; nunca valores de secretos.  
> Última actualización: 21/12/2026 (ART)

## Enlaces y cuentas

- **Repositorio:** https://github.com/ivancapurro/riometrics (público, rama default `main`)
- **Project (tablero):** https://github.com/users/ivancapurro/projects/3
- **Issues:** https://github.com/ivancapurro/riometrics/issues
- **Notion archivado (histórico, solo lectura):** https://app.notion.com/p/413303816f1781bfafe5fad75dc0cb7d
- **Cuenta dueña (GitHub y Vercel):** `ivancapurro` (cuenta personal de GitHub; Vercel Hobby, scope/team `ivancapurro`, sin tarjeta ni add-ons pagos; costo total $0)
- **Telegram:** bot `riometrics_alertas_bot` (creado con `@BotFather`, administrador del canal) y canal público https://t.me/Riometrics (avisos F9, issue #32). Los dos avisos dependen de un interruptor: ver «Prender y apagar los avisos de Telegram». El chat privado de avisos internos (F10, issue #33) no se documenta acá.
- **Neon:** proyecto Free sin medio de pago cargado para `prefectura_readings`, historial de Prefectura Naval en `riometrics-server`.

## Producción y dev

Decisión de Ivan del 21/12/2026: el dominio propio es producción y la dirección de Vercel es dev.

| | Producción | Dev |
|---|---|---|
| Dirección | https://riometrics.info | https://riometrics.vercel.app |
| Rama | `main` | `dev` |
| Entorno de Vercel | Production | Preview, con el dominio asignado a la rama `dev` |
| Quién entra | Cualquiera | Quien inicia sesión en Vercel con acceso al proyecto |
| Buscadores | Sí | No: pide login y manda `X-Robots-Tag: noindex` (`web/next.config.ts`) |
| OK de Ivan | En cada deploy, atado al SHA | No hace falta: no toca producción |

**Estado:** pasos 1 a 5 hechos. Desde el 22/12/2026 a las 11:11 ART, `riometrics.vercel.app` redirige a riometrics.info. El 21/01/2027 pasa a ser dev, con el OK de Ivan (paso 6). Hasta entonces, dev se ve en la dirección que Vercel le da a la rama: `riometrics-git-dev-ivancapurro.vercel.app`. Actualizar esta línea al hacer el paso 6.

**El dominio.** Ivan compró `riometrics.info` en Vercel el 21/12/2026. Vence el 21/12/2027 y tiene la renovación automática prendida. Los DNS los maneja Vercel. Es el único gasto: el hosting sigue en $0.

**Qué comparten.** Dev es solo la página. Lee las mismas fuentes y la misma API (`riometrics-server`) que producción. No hay un `riometrics-server` de dev, así que un cambio en `server/` no se prueba ahí. Los links canónicos y el sitemap de dev apuntan a riometrics.info.

### Publicar en dev

`dev` es una rama descartable: apunta al commit que se está probando. Nadie trabaja en ella y no se mergea a `main`.

1. Llevar la rama al commit del PR: `git push --force origin <sha>:refs/heads/dev`.
2. Crear el deployment con la API o el conector de Vercel: proyecto `riometrics`, `gitSource` con `ref: "dev"` y ese SHA, sin `target`. Sin `target`, Vercel lo hace Preview.
3. Abrir la dirección de dev con la sesión de Vercel y confirmar que el deployment es de ese SHA.

### Publicar en producción

1. Con el OK de Ivan atado al SHA del head, mergear el PR a `main`. El merge no publica nada.
2. Con su OK para publicar, crear el deployment del commit de `main` con `target: "production"`.
3. Revisar https://riometrics.info: la altura, y que la consola no tenga errores.

### El cambio, en orden

Cada paso espera a que el anterior esté bien. Los pasos en Vercel y los deploys esperan el OK de Ivan.

1. **Dominio.** `riometrics.info` abre con HTTPS y muestra la misma altura que `riometrics.vercel.app`. Si todavía no abre, faltan propagar los DNS: no seguir.
2. **Merge del PR #173.** Desde ese momento el redeploy diario lee `riometrics.info`. Antes del merge, confirmar en Vercel que `riometrics.info` apunta al deployment de producción.
3. **Deploy de `web`.** Revisar en riometrics.info el `rel="canonical"` de una ciudad, `/robots.txt`, `/sitemap.xml` y `/llms.txt`: todos nombran riometrics.info. Después, consultar `https://riometrics.info/mcp` y comparar la altura con la de la página.
4. **Deploy de `server`.** Cambia el link del aviso de Telegram y el `User-Agent`. Revisar que `/api/prefectura/stations` responda 200 y, después de las 14:00, que el aviso del canal traiga el link nuevo.
5. **Redirección, 30 días.** Recién cuando el redeploy diario (10:00 ART) terminó bien leyendo `riometrics.info`:
   1. Es una regla de ruteo del proyecto `riometrics` en Vercel, no la redirección del dominio, que el conector no puede editar. No está en el repo ni en `web/vercel.json`, y sigue activa en cada deploy.
   2. Se llama «Redirigir riometrics.vercel.app a riometrics.info» (id `67acfec3-23c9-40bc-a9a5-d84a8201e151`). Con host `riometrics.vercel.app`, manda `^/(.*)$` a `https://riometrics.info/$1` con código **307**. Con 308 el navegador guarda la redirección y después no dejaría entrar a dev.
   3. `curl -sI https://riometrics.vercel.app/ciudad/goya` responde 307 con `Location: https://riometrics.info/ciudad/goya`.
   4. Si hace falta dev en ese tiempo, crear la rama `dev` desde `main` y publicar en dev.
6. **Dev, el 21/01/2027:**
   1. Crear la rama `dev` desde `main`, si no existe.
   2. Sacar primero la regla del paso 5. Vale para todos los entornos, así que si queda, dev también redirige. Con la Vercel CLI: `vercel routes disable 67acfec3-23c9-40bc-a9a5-d84a8201e151 --project riometrics` y después `vercel routes publish --project riometrics`. Sin publicar, el cambio queda preparado y la regla sigue activa.
   3. En Vercel, `riometrics` > **Settings** > **Domains** > `riometrics.vercel.app` > **Edit**: pasarlo a **Preview** con la rama `dev`.
   4. Publicar en dev. Vercel no mueve el dominio hasta que hay un deployment nuevo de esa rama.
   5. Sin sesión de Vercel, https://riometrics.vercel.app tiene que pedir login. Con sesión, la respuesta trae `X-Robots-Tag: noindex`.
   6. https://riometrics.info sigue igual.

Para deshacer el paso 5, sacar la regla como en el paso 6. Para deshacer el paso 6, volver a asignar `riometrics.vercel.app` a **Production** y publicar producción de nuevo.

**Los links viejos.** Durante los 30 días, quien tenga guardado `riometrics.vercel.app` llega solo a riometrics.info. Después del paso 6 ve el login de Vercel, no la altura. Un asistente conectado a `riometrics.vercel.app/mcp` también deja de responder ahí, así que ChatGPT y Claude se conectan directo con riometrics.info.

**A mano, fuera del repo.** El sitio web que muestra el repo en GitHub, los links fijados en el canal de Telegram y el registro de la prueba de Chrome (más abajo).

## Hosting y deploys

- **Proyecto Vercel `riometrics` (`web/`):**
  - URL: https://riometrics.info (producción) y https://riometrics.vercel.app (dev). Ver «Producción y dev».
  - Root Directory: `web` (Next.js App Router con ISR en `/ciudad/[slug]`, sin `output: "export"`)
  - `web/vercel.json` tiene `git.deploymentEnabled: false` (no hay deploys automáticos por git).
  - Sin variables de entorno ni secretos propios. `web/next.config.ts` lee `VERCEL_ENV`, que la pone Vercel.
  - CSP en `web/vercel.json` permite `connect-src` a `alerta.ina.gob.ar`, `api.open-meteo.com`, `riometrics-server.vercel.app` y `tiles.openfreemap.org`.
- **Proyecto Vercel `riometrics-server` (`server/`):**
  - URL: https://riometrics-server.vercel.app
  - Root Directory: `server` (funciones Vercel: `server/api/cron/telegram.ts`, `server/api/prefectura*`)
  - Región: `gru1`
  - `git.deploymentEnabled: false`
  - Creado por Ivan el 11/11/2026; producción deployada con OK de Ivan el 13/11/2026 (commit `2bed71c`).
- **Cómo corren los deploys:**
  - Los deploys a producción de ambos proyectos NO son automáticos.
  - Solo los hace el Tech Lead, con el OK explícito de Ivan en cada deploy, desde la Vercel CLI del box (sesión de la cuenta de Ivan, `--prod --scope ivancapurro`, deploy desde un `git archive` del commit) o la API de Vercel.
  - No se despliega desde WSL (no tiene auth de Vercel).
  - **Rollback:** re-promover un deployment anterior desde el dashboard de Vercel (a confirmar).

## Secretos y variables

Ninguno de estos valores se guarda en el repositorio. El proyecto `riometrics` (`web`) no tiene variables.

| Nombre | Dónde vive | Tipo | Vencimiento / rotación |
|---|---|---|---|
| `VERCEL_TOKEN` (token «riometrics-redeploy», scope: proyecto `riometrics`) | GitHub Actions secret del repo `ivancapurro/riometrics` | n/a | Creado 09/11/2026; vence 09/11/2027 (recordatorio en el calendario de Ivan el 19/10/2027) |
| `VERCEL_TEAM_ID` | GitHub Actions variable del repo `ivancapurro/riometrics` (no secreta, opcional) | n/a | No vence |
| `CRON_SECRET` | Vercel, proyecto `riometrics-server` (solo Production) | `sensitive` | desconocido, completar |
| `TELEGRAM_PUBLIC_ENABLED` | Vercel, proyecto `riometrics-server` (solo Production). No está cargada: canal público apagado | `plain` | No vence |
| `TELEGRAM_PRIVATE_ENABLED` | Vercel, proyecto `riometrics-server` (solo Production). No está cargada: aviso privado apagado | `plain` | No vence |
| `TELEGRAM_BOT_TOKEN` | Vercel, proyecto `riometrics-server` (solo Production) | `sensitive` | desconocido, completar (Telegram no lo vence; se rota a mano en `@BotFather`) |
| `TELEGRAM_CHANNEL_ID` | Vercel, proyecto `riometrics-server` (solo Production) | `encrypted` | No vence |
| `TELEGRAM_PRIVATE_CHAT_ID` | Vercel, proyecto `riometrics-server` (solo Production). No está cargada al 22/12/2026 | sin cargar | No vence |
| `BLOB_READ_WRITE_TOKEN` | Vercel, proyecto `riometrics-server` (inyectado por Vercel al vincular el Blob store privado) | `sensitive` | desconocido, completar |
| `BLOB_STORE_ID` | Vercel, proyecto `riometrics-server` | `plain` | No vence |
| `BLOB_WEBHOOK_PUBLIC_KEY` | Vercel, proyecto `riometrics-server` | `plain` | desconocido, completar |
| `PREFECTURA_DB_WRITE_URL` | Vercel, proyecto `riometrics-server` (solo Production) | `sensitive` | Rol `prefectura_ingest`; rotar en consola de Neon |
| `PREFECTURA_DB_READ_URL` | Vercel, proyecto `riometrics-server` (solo Production, pooled) | `sensitive` | Rol `prefectura_reader`; rotar en consola de Neon |

## Cron y automatizaciones

- **Vercel Cron (`server/vercel.json`, proyecto `riometrics-server`):**
  - Endpoint: `/api/cron/telegram`, horario `0 17 * * *` UTC (14:00 ART).
  - Exige `Authorization: Bearer <CRON_SECRET>` (sin eso responde `401`; otro método responde `405`).
  - Registrado en producción el 13/11/2026. Corre todos los días y guarda la lectura. Con el canal prendido, publica en https://t.me/Riometrics solo cuando el río cruza un nivel, cuando cambia la tendencia o cuando el INA corrige un aviso.
- **Vercel Schedule (`server/vercel.json`, proyecto `riometrics-server`):**
  - Schedule `prefectura-ingest`: `0 */2 * * *` (`America/Argentina/Buenos_Aires`, `jitter: 15`) hacia la función privada `api/prefectura/ingest.ts` (`schedule/v1beta`, región `gru1`).
- **GitHub Action `redeploy-diario` (`.github/workflows/redeploy-diario.yml`):**
  - Corre todos los días a las `13:00` UTC (10:00 ART) y admite ejecución manual (`workflow_dispatch`).
  - Vuelve a deployar a producción exactamente el commit que sirve hoy el dominio `riometrics.info` (`web/`) para refrescar datos del build (p. ej. aviso El Niño); si no puede leer ese deployment, falla sin deployar.
  - Usa el secret `VERCEL_TOKEN` y la variable opcional `vars.VERCEL_TEAM_ID`.
- **GitHub Action `ina-sin-dato.yml`:**
  - Corre a las `19:00` UTC (16:00 ART) usando `github.token`.
  - Abre o cierra el issue «INA sin dato hoy» si la serie 18 de Paso de la Patria no publicó lectura.
- **GitHub Action `ci.yml`:**
  - Corre en cada `pull_request` (`lint`, `typecheck`, `test`, `build`, `test:export`, `npm audit --audit-level=high` en `web` y `server`, y `gitleaks` sobre los commits del PR), sin secrets. El job `specs` avisa, sin fallar, si cambia código de `web/` o `server/` y no `specs/`.
- **Dependabot:** configurado en `.github/dependabot.yml` con actualizaciones semanales agrupadas (1 PR por ecosistema/directorio: `/web` npm, `/server` npm y `github-actions`, límite 2). `server/package.json` mantiene un `overrides` de `zod` hasta que `@vercel/oidc` 3.x actualice `@vercel/cli-config`.

## Prender y apagar los avisos de Telegram

Cada aviso tiene su variable en el proyecto `riometrics-server`, solo en Production. Está prendido únicamente si vale `true`, en minúsculas. Sin la variable, o con otro valor, está apagado.

| Variable | Qué prende | Qué más necesita |
|---|---|---|
| `TELEGRAM_PUBLIC_ENABLED` | Los avisos del canal público | `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHANNEL_ID` |
| `TELEGRAM_PRIVATE_ENABLED` | El control interno, que va al chat privado | `TELEGRAM_BOT_TOKEN` y `TELEGRAM_PRIVATE_CHAT_ID` |

1. Cargar o cambiar la variable en Vercel, `riometrics-server` > **Settings** > **Environment Variables**, solo en Production.
2. Deployar `server`, con el OK de Ivan. Un cambio de variable no llega al deployment que ya está publicado.
3. Después de las 14:00 ART, revisar que `/api/cron/telegram` haya respondido 200. Con el canal prendido y sin sus variables responde 500.

Con el canal apagado, el cron sigue corriendo y guardando la lectura del día. Al prenderlo no publica lo que pasó mientras estuvo apagado: avisa desde el próximo cambio. El canal queda mostrando su último aviso, así que conviene fijar ahí un mensaje que diga que los avisos están en pausa.

## Prueba de WebMCP en Chrome

Para el público, Chrome activa WebMCP solo en los sitios registrados en su prueba. El registro pide una cuenta de Google y aceptar términos, así que lo hace Ivan.

1. Entrar a https://developer.chrome.com/origintrials/#/register_trial/4163014905550602241 con la cuenta de Google.
2. En el origen, poner `https://riometrics.info`, sin barra final. No hace falta la opción de terceros. El registro vale para esa dirección sola: en dev se prueba con el flag de abajo.
3. Copiar el valor que da Chrome y sumarlo a `ORIGIN_TRIAL_REGISTRATIONS`, en `web/src/lib/constants.ts`, en un PR. Va en el HTML de la página, así que no es un secreto.
4. Deployar `web`, con el OK de Ivan.

El registro vence. Chrome avisa por mail para renovarlo, y ahí se repiten los pasos 3 y 4. Edge tiene su propia prueba: su valor va en la misma lista.

Para probar sin registro: `chrome://flags/#enable-webmcp-testing` en Chrome de escritorio.

## Servidor MCP

Dirección: `https://riometrics.info/mcp`. No tiene claves ni configuración. Se publica con el deploy de `web`.

**Conectarlo en Claude.** Sirve en todos los planes; el gratis permite un solo conector propio.

1. En la web de Claude, abrir los conectores, **Add** y **Add custom connector**.
2. Poner la dirección, elegir **No sign-in** y confirmar con **Add**.
3. En un chat, prenderlo desde **+** > **Connectors**.

**Conectarlo en ChatGPT.** Se agrega solo desde la web.

1. En https://chatgpt.com/plugins, tocar **+** y **Add custom MCP server**.
2. Poner un nombre y la dirección, y elegir **No authentication**.
3. Leer el aviso de riesgo, aceptarlo y tocar **Create as a plugin**.
4. Instalarlo y llamarlo en un chat con `@`.

Los pasos salen de la documentación de Anthropic y OpenAI leída el 21/12/2026. Las páginas de OpenAI no coinciden en los planes: la de ayuda nombra Business, Enterprise y Edu, y la de precios lista el modo desarrollador en Plus y Pro y no en Free ni Go.

**La tarjeta.** Al preguntar por la altura actual, Claude y ChatGPT pueden mostrar una tarjeta. No hay que configurar nada. Claude la muestra en la web, el escritorio y el teléfono, y la primera vez puede pedir permiso. Si no aparece, la altura sigue saliendo en texto.

- Los chats guardan la lista de consultas. Si el conector ya estaba agregado y la tarjeta no aparece, probar con sacarlo y volver a agregarlo.
- Al cambiar un archivo de `web/src/lib/mcp/card/`, subir el número de `RIVER_CARD_URI` en `river-card-resource.ts`. Si no, los chats siguen mostrando la anterior.

**Si alguien abusa.** En Vercel, proyecto `riometrics`, **Firewall** > **Configure** > **New Rule**, con **Request Path** igual a `/mcp`:

- **Deny** lo corta al instante, sin deploy, y la página sigue.
- **Rate Limit** limita por IP. Hobby incluye una regla y 1 M de pedidos permitidos. ChatGPT y Claude comparten IP entre muchas personas, así que el límite tiene que ser alto.

## Servicios externos / fuentes de datos

Todas las fuentes operan sin API key:

- **INA** (https://alerta.ina.gob.ar): consultado desde el navegador.
- **Prefectura:** consultado vía `server/api/prefectura`.
- **NOAA (El Niño / ENSO):** leído en build.
- **Copernicus Sentinel-2:** imágenes satelitales en color real.
- **Open-Meteo:** lluvia a 7 días (uso no comercial + atribución).

## Qué NO hacer

- Nunca guardar valores de secretos, tokens, contraseñas ni IDs de chats privados en el repo o en documentación.
- Nunca mergear ni deployar a producción sin el OK explícito de Ivan.
- No desplegar desde WSL (no hay autenticación de Vercel).
- No pasar de planes gratuitos ($0) a planes pagos sin el OK de Ivan.
- No documentar el chat privado de avisos internos (F10, issue #33).

## Tablero (Project): Status y workflows

- Valores de Status, en orden: `Backlog`, `Ready`, `In progress`, `In review`, `Done`, `Paused`. Se trabaja solo desde `Ready` (ver `AGENTS.md`, sección `Flujo de trabajo`).
- Workflows integrados del Project (Project settings > Workflows; se configuran a mano, GitHub no tiene API para esto): *Item added to project* -> `Backlog`, *Item closed* -> `Done`, *Pull request merged* -> `Done`, *Pull request linked to issue* -> `In review`, *Auto-close issue* activado. Verificarlos después de cualquier cambio en las opciones de Status: al editar las opciones, los workflows se apagan.

## Alta inicial de Neon, manual antes del deploy de #112

1. Crear proyecto Neon Free sin medio de pago cargado.
2. Crear en la consola de Neon los roles `prefectura_ingest` y `prefectura_reader`.
3. Ejecutar como owner `server/db/migrations/0001_prefectura_readings.sql` y luego `server/db/roles/0001_prefectura_grants.sql`.
4. Configurar `PREFECTURA_DB_WRITE_URL` con el rol `prefectura_ingest` y `PREFECTURA_DB_READ_URL` con el rol `prefectura_reader` usando el connection string pooled, solo en Production del proyecto `riometrics-server` en Vercel.
5. Desplegar `riometrics-server` y verificar el schedule `prefectura-ingest` en la pestaña Schedules de Vercel.

## Pendientes por completar

- `CRON_SECRET`: vencimiento / rotación (`desconocido, completar`).
- `TELEGRAM_BOT_TOKEN`: vencimiento / política de rotación (`desconocido, completar`).
- `BLOB_READ_WRITE_TOKEN`: vencimiento / rotación (`desconocido, completar`).
- `BLOB_WEBHOOK_PUBLIC_KEY`: vencimiento / rotación (`desconocido, completar`).
- `docs/deploy-vercel.md` describe solo el proyecto web («no hay backend»); falta documentar ahí el alta de `riometrics-server` (por ahora la fuente es este archivo).
