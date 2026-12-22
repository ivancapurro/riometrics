# Operaciones — riometrics

> Solo nombres y ubicaciones; nunca valores de secretos.  
> Última actualización: 13/11/2026 (ART)

## Enlaces y cuentas

- **Repositorio:** https://github.com/ivancapurro/riometrics (privado, rama default `main`)
- **Project (tablero):** https://github.com/users/ivancapurro/projects/3
- **Issues:** https://github.com/ivancapurro/riometrics/issues
- **Notion archivado (histórico, solo lectura):** https://app.notion.com/p/413303816f1781bfafe5fad75dc0cb7d
- **Cuenta dueña (GitHub y Vercel):** `ivancapurro` (cuenta personal de GitHub; Vercel Hobby, scope/team `ivancapurro`, sin tarjeta ni add-ons pagos; costo total $0)
- **Telegram:** bot `riometrics_alertas_bot` (creado con `@BotFather`, administrador del canal) y canal público https://t.me/Riometrics (aviso diario F9, issue #32). El chat privado de avisos internos (F10, issue #33) no se documenta acá.
- **Neon:** proyecto Free sin medio de pago cargado para `prefectura_readings`, historial de Prefectura Naval en `riometrics-server`.

## Hosting y deploys

- **Proyecto Vercel `riometrics` (`web/`):**
  - URL: https://riometrics.vercel.app
  - Root Directory: `web` (Next.js App Router con ISR en `/ciudad/[slug]`, sin `output: "export"`)
  - `web/vercel.json` tiene `git.deploymentEnabled: false` (no hay deploys automáticos por git).
  - Sin variables de entorno ni secretos.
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
| `TELEGRAM_BOT_TOKEN` | Vercel, proyecto `riometrics-server` (solo Production) | `sensitive` | desconocido, completar (Telegram no lo vence; se rota a mano en `@BotFather`) |
| `TELEGRAM_CHANNEL_ID` | Vercel, proyecto `riometrics-server` (solo Production) | `encrypted` | No vence |
| `TELEGRAM_PRIVATE_CHAT_ID` | Vercel, proyecto `riometrics-server` (solo Production); a confirmar si ya se cargó | a confirmar | No vence |
| `BLOB_READ_WRITE_TOKEN` | Vercel, proyecto `riometrics-server` (inyectado por Vercel al vincular el Blob store privado) | `sensitive` | desconocido, completar |
| `BLOB_STORE_ID` | Vercel, proyecto `riometrics-server` | `plain` | No vence |
| `BLOB_WEBHOOK_PUBLIC_KEY` | Vercel, proyecto `riometrics-server` | `plain` | desconocido, completar |
| `PREFECTURA_DB_WRITE_URL` | Vercel, proyecto `riometrics-server` (solo Production) | `sensitive` | Rol `prefectura_ingest`; rotar en consola de Neon |
| `PREFECTURA_DB_READ_URL` | Vercel, proyecto `riometrics-server` (solo Production, pooled) | `sensitive` | Rol `prefectura_reader`; rotar en consola de Neon |

## Cron y automatizaciones

- **Vercel Cron (`server/vercel.json`, proyecto `riometrics-server`):**
  - Endpoint: `/api/cron/telegram`, horario `0 17 * * *` UTC (14:00 ART).
  - Exige `Authorization: Bearer <CRON_SECRET>` (sin eso responde `401`; otro método responde `405`).
  - Registrado en producción el 13/11/2026. Publica el aviso diario en https://t.me/Riometrics.
- **Vercel Schedule (`server/vercel.json`, proyecto `riometrics-server`):**
  - Schedule `prefectura-ingest`: `0 */2 * * *` (`America/Argentina/Buenos_Aires`, `jitter: 15`) hacia la función privada `api/prefectura/ingest.ts` (`schedule/v1beta`, región `gru1`).
- **GitHub Action `redeploy-diario` (`.github/workflows/redeploy-diario.yml`):**
  - Corre todos los días a las `13:00` UTC (10:00 ART) y admite ejecución manual (`workflow_dispatch`).
  - Vuelve a deployar a producción exactamente el commit que sirve hoy el alias `riometrics.vercel.app` (`web/`) para refrescar datos del build (p. ej. aviso El Niño); si no puede leer ese deployment, falla sin deployar.
  - Usa el secret `VERCEL_TOKEN` y la variable opcional `vars.VERCEL_TEAM_ID`.
- **GitHub Action `ina-sin-dato.yml`:**
  - Corre a las `19:00` UTC (16:00 ART) usando `github.token`.
  - Abre o cierra el issue «INA sin dato hoy» si la serie 18 de Paso de la Patria no publicó lectura.
- **GitHub Action `ci.yml`:**
  - Corre en cada `pull_request` (`lint`, `typecheck`, `test`, `build`, `test:export`, `npm audit --audit-level=high` en `web` y `server`, y `gitleaks` sobre los commits del PR), sin secrets. El job `specs` avisa, sin fallar, si cambia código de `web/` o `server/` y no `specs/`.
- **Dependabot:** configurado en `.github/dependabot.yml` con actualizaciones semanales agrupadas (1 PR por ecosistema/directorio: `/web` npm, `/server` npm y `github-actions`, límite 2). `server/package.json` mantiene un `overrides` de `zod` hasta que `@vercel/oidc` 3.x actualice `@vercel/cli-config`.

## Prueba de WebMCP en Chrome

Para el público, Chrome activa WebMCP solo en los sitios registrados en su prueba. El registro pide una cuenta de Google y aceptar términos, así que lo hace Ivan.

1. Entrar a https://developer.chrome.com/origintrials/#/register_trial/4163014905550602241 con la cuenta de Google.
2. En el origen, poner `https://riometrics.vercel.app`, sin barra final. No hace falta la opción de terceros.
3. Copiar el valor que da Chrome y sumarlo a `ORIGIN_TRIAL_REGISTRATIONS`, en `web/src/lib/constants.ts`, en un PR. Va en el HTML de la página, así que no es un secreto.
4. Deployar `web`, con el OK de Ivan.

El registro vence. Chrome avisa por mail para renovarlo, y ahí se repiten los pasos 3 y 4. Edge tiene su propia prueba: su valor va en la misma lista.

Para probar sin registro: `chrome://flags/#enable-webmcp-testing` en Chrome de escritorio.

## Servidor MCP

Dirección: `https://riometrics.vercel.app/mcp`. No tiene claves ni configuración. Se publica con el deploy de `web`.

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
