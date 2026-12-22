# Deploy en Vercel Hobby

> Guía del alta inicial. Desde el 21/12/2026 producción es `riometrics.info` y `riometrics.vercel.app` es dev. Cómo se publica cada uno está en [OPERATIONS.md](OPERATIONS.md#producción-y-dev), que manda si algo de acá no coincide.

Estos pasos son para Ivan, y solo cuando él decide deployar. Cada click lo hace Ivan. Este archivo no crea el proyecto, no conecta el repo y no guarda secretos. Ningún agente usa la MCP, la CLI ni la API de Vercel. No hay `VERCEL_TOKEN` ni Deploy Hook.

En `main` ya están #18 (tendencia, issue #15) y #19 (issue #17). `git.deploymentEnabled: false` en `web/vercel.json` y `engines.node` `^22.18.0` ya están en `main`. Cuando esta guía esté mergeada, Ivan puede importar el proyecto.

## Qué se despliega

Se despliega la app Next.js de `web/` con build ISR en `web/.next` (sin `output: "export"` en `web/next.config.ts`). `/` y `/ciudad/[slug]`, para las 13 ciudades de `CITIES`, compilan como ISR (`revalidate = 1800`). En el navegador la página sigue leyendo las series del INA desde `https://alerta.ina.gob.ar` (`web/src/lib/constants.ts`). En `web/` no hay variables de entorno ni secretos. No cargues ninguna. En Hobby, `/` y 13 ciudades cada 30 min suman ~20.160 invocaciones/mes (~2 % del cupo de 1 M); el riesgo real es el límite de 1 M de requests al CDN.

En `main`, `web/vercel.json` tiene los mismos headers y `"git": { "deploymentEnabled": false }`.

## Requisitos

- Plan [Vercel Hobby](https://vercel.com/docs/plans/hobby): es gratis, no tiene ciclo de facturación, y el [uso comercial](https://vercel.com/docs/limits/fair-use-guidelines) no entra. Uso personal, no comercial.
- Repo privado `ivancapurro/riometrics`, de la cuenta personal de GitHub. En Hobby, un repo privado de una organización de GitHub no se puede deployar ([Git](https://vercel.com/docs/git)).
- La página de Git es ambigua sobre la regla de autor del commit en un repo personal: una frase la limita a organizaciones de GitHub y otra exige que el autor sea el dueño del team Hobby ([Git](https://vercel.com/docs/git)). Con los deploys automáticos apagados, acá no importa.
- Sin tarjeta y sin método de pago. Si el alta pide una tarjeta: **verificar en el dashboard** y frenar.
- Sin add-on pago y sin uso on-demand. Hobby no permite comprar uso extra; al pasar el cupo, el uso se pausa ([planes](https://vercel.com/docs/plans), [precios](https://vercel.com/pricing)). No pases a Pro. El único dominio comprado es `riometrics.info` (Ivan, 21/12/2026). No actives Web Analytics, Speed Insights ni otro add-on. Drains son de Pro y Enterprise ([Project settings](https://vercel.com/docs/project-configuration/project-settings)).
- La GitHub App de Vercel la instala solo Ivan: **Only select repositories** → `riometrics`.

## Decisión de Ivan (1a+2a)

Ivan eligió 1a+2a. Los deploys automáticos quedan apagados con `git.deploymentEnabled: false` en `web/vercel.json` ([Git Configuration](https://vercel.com/docs/project-configuration/git-configuration)). Ese cambio, y `engines.node` en `^22.18.0`, ya están en `main` (issue #17 / PR #19). Los textos de tendencia también (PR #18). Cuando esta guía esté mergeada, Ivan puede importar el proyecto.

El deploy manual lo hace Ivan desde **Create Deployment**, eligiendo el commit ([Deploying Git Repositories](https://vercel.com/docs/git): **Deployments** → **Create Deployment**, con el SHA). La etiqueta exacta de esa pantalla: **verificar en el dashboard**. Que **Create Deployment** funcione con `deploymentEnabled: false`, y si un commit de `main` desplegado así va a producción o a preview: **verificar en el primer deploy manual**.

## Pasos, solo con el OK de Ivan

La doc de Git describe el alta así: botón **New Project**, elegir el repo, y en la pantalla de configuración elegir el preset, el root directory, la salida del build y las variables de entorno ([Deploying Git Repositories](https://vercel.com/docs/git)). El botón **Deploy** de esa pantalla crea el primer deployment. Es siempre de producción, también al importar el repo, y en cuanto termina bien Vercel lo publica en el dominio de producción ([First deployment](https://vercel.com/docs/deployments/environments#first-deployment)). `git.deploymentEnabled: false` apaga los deploys automáticos de cada commit ([Git Configuration](https://vercel.com/docs/project-configuration/git-configuration)); no cancela ese primer **Deploy**. Si la pantalla ofrece otra acción que no despliega: **verificar en el dashboard**.

Antes de apretar Deploy, confirmá que el HEAD de main es el SHA revisado.
1. Con #18 y #19 ya en `main`, importá `ivancapurro/riometrics` cuando esta guía esté mergeada. Si la GitHub App todavía no está, instalala vos, con **Only select repositories** y solo `riometrics`.
2. Root Directory: `web`. En la pantalla de import se elige el root directory ([misma página](https://vercel.com/docs/git)). Si Vercel trata el repo como monorepo, la doc dice usar **Edit** para elegir el directorio ([Managing projects](https://vercel.com/docs/projects/managing-projects)). Después, el valor se ve en **Build and Deployment → Root Directory** ([Configuring a Build](https://vercel.com/docs/builds/configure-a-build)). Si el control no se llama Root Directory: **verificar en el dashboard**. El valor es `web`. Con otro root no hay package.json y el build falla.
3. Framework Preset: **Next.js**. Si la detección ya dice Next.js, dejalo.
4. Dejá los comandos que completa el preset. No actives **Override**.
   - **Build Command.** Con Next.js, Vercel usa el script `build` de `package.json` ([Configuring a Build](https://vercel.com/docs/builds/configure-a-build)). En `web/package.json` ese script corre `next build`.
   - **Install Command.** Con `web/package-lock.json`, la doc dice `npm install` ([Package Managers](https://vercel.com/docs/package-managers)). El install corre en el Root Directory ([Configuring a Build](https://vercel.com/docs/builds/configure-a-build)). El texto exacto de la pantalla: **verificar en el dashboard**. No lo cambies.
5. Environment Variables: vacío. No hay claves para esta página.
6. Node.js 22 sale de `engines.node` `^22.18.0` en `web/package.json` (PR #19). La tabla de Vercel mapea `^22.0.0` al último 22.x ([Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)). No lo cambies en el selector de **Build and Deployment**. [Accessing Build Logs](https://vercel.com/docs/deployments/logs) no nombra una línea que muestre la versión de Node. Qué línea es: **verificar en el primer deploy manual**.
7. Con ese SHA ya confirmado, apretá **Deploy**.

## Después del primer deploy

Un proyecto nuevo hereda el default de Deployment Protection del team ([Deployment Protection](https://vercel.com/docs/deployment-protection)). Antes de cualquier **Create Deployment** de un commit que no sea de `main`, en **Settings → Deployment Protection** confirmá **Standard Protection** y **Vercel Authentication**: **verificar en el dashboard**. Standard Protection protege todo menos los dominios de producción. Password Protection no está en Hobby y es de pago ([methods](https://vercel.com/docs/deployment-protection/methods-to-protect-deployments)). No la actives. No actives Protection Bypass for Automation: eso crea un secret ([bypass](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation)).

## Qué queda en `web/.next`

`next build` (sin `output: "export"`) escribe el build ISR en `web/.next`. El test `web/src/lib/static-export.test.ts` lee `web/.next` (manifiesto `prerender-manifest.json`, HTML en `.next/server/app/` y assets en `.next/static/`).

Las rutas de la app son `/` (`web/src/app/page.tsx`, `initialRevalidateSeconds: 1800`) y `/ciudad/[slug]` (`web/src/app/ciudad/[slug]/page.tsx`, 13 slugs prerenderizados con `initialRevalidateSeconds: 1800` y `fallback: false`).

**Output Directory.** Con Framework Preset **Next.js**, Vercel configura el output directory solo y no debe haber ningún override en **Output Directory** ni `outputDirectory` en `web/vercel.json`. No actives Override. El texto que muestra el campo: **verificar en el dashboard**.

## Verificación después del deploy

`curl` solo contra el dominio de producción, `riometrics.info`. Vercel asigna un dominio con el nombre del proyecto, terminado en `.vercel.app`, y los del proyecto se ven en **Settings → Domains** ([Working with domains](https://vercel.com/docs/domains/working-with-domains)). No uses una URL de preview: Standard Protection la deja detrás de Vercel Authentication. Los headers de un preview se miran en DevTools, con Ivan logueado.

`web/vercel.json` manda estos headers a `/(.*)`. La propiedad `headers` de `vercel.json` aplica a archivos estáticos ([vercel.json](https://vercel.com/docs/project-configuration/vercel-json#headers)). Next.js lista `headers` de `next.config` como no soportado en el export estático ([static exports](https://nextjs.org/docs/app/guides/static-exports)); este repo no los define ahí.

```bash
curl -sI "https://<dominio>/"
curl -sI "https://<dominio>/no-existe"
```

`<dominio>` es `riometrics.info`. `/no-existe` no es una ruta de la app (`/` y `/_not-found` sí existen en el export). El status es el que imprime ese `curl`: se espera `404`, servido desde `404.html`. Los headers de seguridad tienen que estar igual en las dos respuestas.

`Content-Security-Policy` tiene que ser exactamente este valor, sin directivas de más:

```text
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self' https://tiles.openfreemap.org; worker-src 'self' blob:; connect-src https://alerta.ina.gob.ar https://api.open-meteo.com https://riometrics-server.vercel.app https://tiles.openfreemap.org; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'
```

También:
- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`

HSTS lo pone Vercel, no `vercel.json`. En un host `*.vercel.app` la doc muestra:

```text
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload;
```

Fuente: [Encryption and TLS](https://vercel.com/docs/cdn-security/encryption). En un dominio propio, como `riometrics.info`, la misma página muestra `Strict-Transport-Security: max-age=63072000;`. Si el valor no es ese, anotalo.

En el navegador, abrí la URL de producción. Primero puede decir «Cargando la lectura del INA…». Después tienen que verse:
- la altura
- el estado: Debajo del nivel de alerta, Sobre nivel de alerta o Sobre nivel de evacuación
- la antigüedad, en la línea «Medido el … por la mañana, …» (lectura con sello 00:00) o «Medido el … a las HH:MM, …» (lectura con hora real)
- al pie, «Fuentes y siglas», con una línea por cada sigla que aparece en la página (hoy solo INA)
- en Paso de la Patria, debajo del gráfico, «Hoy contra otros años», el ranking de picos desde 1956 y la nota del cero de la escala. Una fecha sin lectura dice `sin dato`
- la tendencia, con el texto de #18. En los ejemplos, el espacio antes de `cm` y de `días` es U+00A0 (`formatNumberUnit`). `Subió 12 cm desde el 19/10 (en 3 días)`. `Igual desde el DD/MM` no lleva `cm` (ayer queda `Igual desde el 21/10`). Si la base tiene entre 2 y 7 días de calendario ART y la altura no cambió, sigue sin `cm`: `Igual desde el 18/10 (en 4 días)`. Si la base tiene más de 7 días, o no hay lectura anterior, no hay línea de tendencia. La altura, el estado y la antigüedad sí.

En producción, la consola no tiene que mostrar violaciones de CSP. En un preview, las violaciones que vienen del Toolbar (`vercel.live`) se esperan. La CSP no se ensancha para dejarlo pasar. Apagar el Toolbar es opcional: **Settings → General → Vercel Toolbar**, Preview en **Off** ([Managing the toolbar](https://vercel.com/docs/vercel-toolbar/managing-toolbar)).

## Si aparece «INA no responde»

El texto exacto es `INA no responde. No se pudo leer la altura del río.` Hay un botón **Reintentar**. Eso es un fallo de la lectura en el navegador (red, timeout, HTTP, cuerpo o payload). No hay un servidor que reiniciar ni una env var que completar.

Apretá **Reintentar**. Si sigue igual, mirá la consola. Una violación de CSP sobre `connect-src` corta la lectura si bloquea `https://alerta.ina.gob.ar`: el header tiene que permitir `https://alerta.ina.gob.ar`, `https://api.open-meteo.com` y `https://riometrics-server.vercel.app`, y nada más (el origen de Prefectura solo afecta la línea de Prefectura, nunca al INA). Comparalo con el `curl -sI` de producción.

`El INA no tiene lecturas recientes` es otra pantalla: la respuesta llegó y no hay lecturas usables. No es «INA no responde».

## Riesgo aceptado

`script-src` incluye `'unsafe-inline'` porque el `index.html` de este export trae scripts inline de Next (`__next_f` y el bootstrap de los chunks). Los controles que lo dejan así:
- sin sinks de HTML, fijado por Biome (`noDangerouslySetInnerHtml`) y por `web/src/lib/text-only.test.ts`
- render de texto, no de HTML
- la página no toma texto del usuario
- el contenido es el export estático
- `connect-src` tiene tres orígenes: `https://alerta.ina.gob.ar`, `https://api.open-meteo.com` y `https://riometrics-server.vercel.app`
- `form-action 'none'` y `object-src 'none'`

El backlog es una meta CSP con hashes por página, generados en un paso de postbuild. Este deploy no lo hace. La CSP no se abre para el Toolbar.

## Rollback

Para volver a un deployment que ya estuvo en producción, en el overview del proyecto: tile **Production Deployment**, **Instant Rollback**. En Hobby solo se puede volver al deployment de producción inmediato anterior ([Instant Rollback](https://vercel.com/docs/instant-rollback)). Después de usarlo, los deploys nuevos no llegan al dominio hasta promover uno. Cuándo conviene y qué hacer después está en [OPERATIONS.md](OPERATIONS.md#volver-atrás).

En este repo un preview no se promueve: se mergea el PR y se deploya `main` ([OPERATIONS.md](OPERATIONS.md#del-pr-a-producción)). La opción existe igual: **Deployments**, menú del deployment, **Promote to Production** ([Promoting Deployments](https://vercel.com/docs/deployments/promoting-a-deployment)).

Para cortar la conexión con Git: **Settings → Git → Connected Git Repository → Disconnect** ([Git settings](https://vercel.com/docs/project-configuration/git-settings)). Esa página no dice que desconectar baje el sitio. Para borrar el proyecto y sus deployments: **Settings → General → Delete Project** ([Managing projects](https://vercel.com/docs/projects/managing-projects)).

## Avisos de Telegram en riometrics-server

La página (`web/`) sigue sin variables de entorno. El cron de Telegram corre en el proyecto `riometrics-server` (Root Directory `server/`). Ivan carga estos nombres solo en **Production**. No van en Preview, ni en Development, ni en el repo:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHANNEL_ID`
- `CRON_SECRET`
- `BLOB_READ_WRITE_TOKEN`

`BLOB_READ_WRITE_TOKEN` no se pega a mano: se crea un Blob store **privado** y se vincula solo a `riometrics-server`. No se comparte con el proyecto de la página. El cron es `0 17 * * *` (14:00–14:59 ART) en `server/vercel.json`, hacia `/api/cron/telegram`. `git.deploymentEnabled` queda en `false`.

## Redeploy diario

`.github/workflows/redeploy-diario.yml` corre a las 13:00 UTC (`0 13 * * *`) y también con `workflow_dispatch`. Pide el deployment que sirve `riometrics.info` con [`GET /v13/deployments/{idOrUrl}`](https://vercel.com/docs/rest-api/deployments/get-a-deployment-by-id-or-url). Si está `READY`, el `target` es `production` y `meta.githubCommitSha` es un SHA de 40 caracteres, lo vuelve a desplegar con `POST /v13/deployments`. Si no hay SHA, no es production READY, o la lectura falla, el job falla y no crea un deployment. No recorre deployments anteriores.

## Qué no hacer

- No deployar sin el OK de Ivan. Con #18 y #19 mergeados, un push no deploya. El deploy manual es **Create Deployment** del commit que él elige. Que eso funcione con `deploymentEnabled: false`, y si un commit de `main` va a producción o a preview: **verificar en el primer deploy manual**.
- No cargar tarjeta, no pasar a Pro, no comprar uso extra, no comprar otro dominio, no activar Analytics, Speed Insights ni otro add-on.
- No poner env vars, secrets ni tokens de Vercel en el repo ni en el proyecto de la página. Los de Telegram van solo en Production de `riometrics-server` (sección de arriba). No crear un `VERCEL_TOKEN`. No crear un Deploy Hook ([Git settings](https://vercel.com/docs/project-configuration/git-settings)).
- Ningún agente usa la MCP, la CLI ni la API de Vercel. La GitHub App y el resto de los clicks son de Ivan.
- No cambiar código, CI ni dependencias para este deploy.

Se borró en el PR #23 (issue #22). Para retomarlo, recuperar src/ scripts/ db/ test/ package.json package-lock.json tsconfig.json desde 82b8e1b. Neon queda dormido fuera del repo; si se decide borrarlo, lo hace Ivan desde la consola de Neon.

## Tests locales

`npm test --prefix web` no necesita build. `web/vitest.config.ts` excluye `src/lib/static-export.test.ts`.

`npm run test:export --prefix web` lee `web/.next` y falla si no existe. Antes:

```bash
npm run build --prefix web
npm run test:export --prefix web
```

El job `web` de `.github/workflows/ci.yml` corre en ese orden: `npm run test`, `npm run build`, `npm run test:export`.
