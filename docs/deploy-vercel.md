# Deploy en Vercel Hobby

Estos pasos son para Ivan, y solo cuando él decide deployar. Este archivo no crea el proyecto, no conecta el repo y no guarda secretos.

## Qué se despliega

Se despliega el export estático de `web/`. `web/next.config.ts` tiene `output: "export"`. No hay backend: la página lee la serie 18 del INA en el navegador, desde `https://alerta.ina.gob.ar` (`web/src/lib/constants.ts`). En `web/` no hay variables de entorno ni secretos. No cargues ninguna.

## Requisitos

- Plan [Vercel Hobby](https://vercel.com/docs/plans/hobby): es gratis, no tiene ciclo de facturación, y el [uso comercial](https://vercel.com/docs/limits/fair-use-guidelines) no entra. Uso personal, no comercial.
- Repo privado `ivancapurro/riometrics`, de la cuenta personal de GitHub. En Hobby, un repo privado de una organización de GitHub no se puede deployar. El autor del commit tiene que ser el dueño del equipo Hobby, con GitHub vinculado a esa cuenta. [Deploying Git Repositories](https://vercel.com/docs/git), [Hobby teams](https://vercel.com/docs/deployments/troubleshoot-project-collaboration).
- Sin tarjeta y sin método de pago. Si el alta pide una tarjeta: **verificar en el dashboard** y frenar.
- Sin add-on pago y sin uso on-demand. Hobby no permite comprar uso extra; al pasar el cupo, el uso se pausa ([planes](https://vercel.com/docs/plans), [precios](https://vercel.com/pricing)). No pases a Pro. No compres un dominio. No actives Web Analytics, Speed Insights ni otro add-on. Drains son de Pro y Enterprise ([Project settings](https://vercel.com/docs/project-configuration/project-settings)).

## Pasos, solo con el OK de Ivan

La doc de Git describe el alta así: botón **New Project**, elegir el repo, y en la pantalla de configuración elegir el preset, el root directory, la salida del build y las variables de entorno. El botón **Deploy** de esa pantalla inicia un deployment ([Deploying Git Repositories](https://vercel.com/docs/git)). En esas páginas no hay un paso para guardar el proyecto sin deployar. Si la pantalla ofrece otra acción que no despliega: **verificar en el dashboard**. Si la única acción es Deploy, apretarla es el deploy.

1. Importá `ivancapurro/riometrics`.
2. Root Directory: `web`. En la pantalla de import se elige el root directory ([misma página](https://vercel.com/docs/git)). Si Vercel trata el repo como monorepo, la doc dice usar **Edit** para elegir el directorio ([Managing projects](https://vercel.com/docs/projects/managing-projects)). Después, el valor se ve en **Build and Deployment → Root Directory** ([Configuring a Build](https://vercel.com/docs/builds/configure-a-build)). Si el control no se llama Root Directory: **verificar en el dashboard**. El valor es `web`. Con otro root, el build usa el `package.json` de la raíz, que no es el de Next.
3. Framework Preset: **Next.js**. Si la detección ya dice Next.js, dejalo.
4. Dejá los comandos que completa el preset. No actives **Override**.
   - **Build Command.** Con Next.js, Vercel usa el script `build` de `package.json` ([Configuring a Build](https://vercel.com/docs/builds/configure-a-build)). En `web/package.json` ese script corre `next build`.
   - **Install Command.** Con `web/package-lock.json`, la doc dice `npm install` ([Package Managers](https://vercel.com/docs/package-managers)). El install corre en el Root Directory ([Configuring a Build](https://vercel.com/docs/builds/configure-a-build)). El texto exacto de la pantalla: **verificar en el dashboard**. No lo cambies.
5. Environment Variables: vacío. No hay claves para esta página.
6. Versión de Node: dejala como viene. `web/package.json` pide `>=22.18`. La versión que muestra el proyecto está en **Build and Deployment**, ítem Node.js version ([Project settings](https://vercel.com/docs/project-configuration/project-settings)). Si no es 22: **verificar en el dashboard** y no sigas.

## Qué queda en `web/out`

`next build` con `output: 'export'` escribe el sitio en `out/`. Esta config no cambia `distDir`, así que el directorio sigue siendo `out` ([static exports](https://nextjs.org/docs/app/guides/static-exports)). El test `web/src/lib/static-export.test.ts` lee `web/out`.

La única ruta de la app es `/` (`web/src/app/page.tsx`). No hay `web/public/`. Un `next build` de este `main` (Next.js 16.4.2) deja en `web/out/`:

- `index.html`, para `/`
- `404.html`
- `_not-found.html` y los `.txt` del payload de esa ruta y de `/`
- JS y CSS en `_next/static/`. Los nombres con hash cambian en cada build.

Con Root Directory `web`, ese directorio es `out/` para Vercel.

**Output Directory.** Si Vercel detecta el framework, configura el output directory solo. El **Override**, o `outputDirectory` en `vercel.json`, pisa ese default ([Configuring a Build](https://vercel.com/docs/builds/configure-a-build), [`outputDirectory`](https://vercel.com/docs/project-configuration/vercel-json#outputdirectory)). `web/vercel.json` no define `outputDirectory`, `buildCommand` ni `installCommand`. No actives Override y no escribas `out` a mano. El texto que muestra el campo: **verificar en el dashboard**.

## Verificación después del deploy

La URL es la de `*.vercel.app`. No agregues un dominio.

`web/vercel.json` manda estos headers a `/(.*)`. La propiedad `headers` de `vercel.json` aplica a archivos estáticos ([vercel.json](https://vercel.com/docs/project-configuration/vercel-json#headers)). Next.js lista `headers` de `next.config` como no soportado en el export estático ([static exports](https://nextjs.org/docs/app/guides/static-exports)); este repo no los define ahí.

```bash
curl -sI "https://<url>/"
curl -sI "https://<url>/no-existe"
```

`<url>` es el host del deployment, sin path. `/no-existe` no es una ruta de la app (`/` y `/_not-found` sí existen en el export). El código de estado de ese path: **verificar en el dashboard**. Los headers de seguridad tienen que estar igual en las dos respuestas.

`Content-Security-Policy` tiene que ser exactamente este valor, sin directivas de más:

```text
default-src 'self'; script-src 'self' 'unsafe-inline'; connect-src https://alerta.ina.gob.ar; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'
```

También:

- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`

HSTS lo pone Vercel, no `vercel.json`. En un host `*.vercel.app` la doc muestra:

```text
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload;
```

Fuente: [Encryption and TLS](https://vercel.com/docs/cdn-security/encryption). Si el valor no es ese, anotalo.

En el navegador, abrí la misma URL. Primero puede decir «Cargando la lectura del INA…». Después tienen que verse:

- la altura
- el estado: Normal, Alerta o Evacuación
- la antigüedad, en la línea «Lectura matinal del …»
- la tendencia (`sube`, `baja` o `igual` … `cm`) cuando hay lectura del día anterior. Si no hay día anterior, esa línea no está; la altura, el estado y la antigüedad sí.

La consola no tiene que mostrar violaciones de CSP.

## Si aparece «INA no responde»

El texto exacto es `INA no responde. No se pudo leer la altura del río.` Hay un botón **Reintentar**. Eso es un fallo de la lectura en el navegador (red, timeout, HTTP, cuerpo o payload). No hay un servidor que reiniciar ni una env var que completar.

Apretá **Reintentar**. Si sigue igual, mirá la consola. Una violación de CSP sobre `connect-src` corta la lectura: el header tiene que permitir `https://alerta.ina.gob.ar` y nada más. Comparalo con el `curl -sI` de arriba.

`El INA no tiene lecturas recientes` es otra pantalla: la respuesta llegó y no hay lecturas usables. No es «INA no responde».

## Riesgo aceptado

`script-src` incluye `'unsafe-inline'` porque el `index.html` de este export trae scripts inline de Next (`__next_f` y el bootstrap de los chunks). El ítem de backlog es pasar a hashes por build. Este deploy no lo hace.

## Rollback

Para volver a un deployment que ya estuvo en producción, en el overview del proyecto: tile **Production Deployment**, **Instant Rollback**. En Hobby solo se puede volver al deployment de producción inmediato anterior ([Instant Rollback](https://vercel.com/docs/instant-rollback)).

Para promover un preview: **Deployments**, menú del deployment, **Promote to Production** ([Promoting Deployments](https://vercel.com/docs/deployments/promoting-a-deployment)).

Para cortar la conexión con Git: **Settings → Git → Connected Git Repository → Disconnect** ([Git settings](https://vercel.com/docs/project-configuration/git-settings)). Esa página no dice que desconectar baje el sitio. Para borrar el proyecto y sus deployments: **Settings → General → Delete Project** ([Managing projects](https://vercel.com/docs/projects/managing-projects)).

## Qué no hacer

- No deployar, ni dejar deploys automáticos, sin el OK de Ivan.
- No cargar tarjeta, no pasar a Pro, no comprar uso extra, no comprar dominio, no activar Analytics, Speed Insights ni otro add-on.
- No poner env vars, secrets ni tokens de Vercel en el repo ni en el proyecto.
- No cambiar código, CI ni dependencias para este deploy.
- No borrar Neon, las migraciones ni el ingest. Ver la sección siguiente.

## Deploys automáticos: decisión abierta

Conectar el repo hace que cada push despliegue. Es el default ([Git](https://vercel.com/docs/git), [Ignored Build Step](https://vercel.com/docs/project-configuration/project-settings): **Automatic**). Cómo apagarlo queda abierto. Este doc no elige.

Opciones que documenta Vercel:

1. **Ignored Build Step → Don't build anything.** **Settings → Build and Deployment → Ignored Build Step**. Si el comando sale con `0`, el deployment queda `CANCELED`. Esos builds cancelados cuentan para la cuota ([Project settings](https://vercel.com/docs/project-configuration/project-settings)).
2. `git.deploymentEnabled: false` en `vercel.json`, para todas las ramas ([Git Configuration](https://vercel.com/docs/project-configuration/git-configuration)). Este PR no toca `web/vercel.json`. Sería un cambio de config aparte.
3. Desconectar el repo, con los pasos de [Git settings](https://vercel.com/docs/project-configuration/git-settings).

## Scope sin base de datos

La página de este deploy no usa base de datos. Neon, `db/migrations/`, `scripts/migrate.ts` y el ingest (`scripts/ingest.ts`, que pide `DATABASE_URL` recién cuando alguien lo corre) quedan en el repo. No se borran. El job `db` de CI tampoco se toca. El plan de fase 2 queda en pausa.

El README de la raíz no se edita en este cambio: el PR agrega solo este archivo. `db/README.md` sigue siendo el procedimiento de la base, para cuando fase 2 se retome.

## Tests locales

`npm test --prefix web` no necesita build. `web/vitest.config.ts` excluye `src/lib/static-export.test.ts`.

`npm run test:export --prefix web` lee `web/out` y falla si no existe. Antes:

```bash
npm run build --prefix web
npm run test:export --prefix web
```

El job `web` de `.github/workflows/ci.yml` corre en ese orden: `npm run test`, `npm run build`, `npm run test:export`.
