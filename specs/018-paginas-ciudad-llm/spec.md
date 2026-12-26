# 018 Páginas por ciudad para que un LLM las pueda citar

Estado: la parte 1 está en main. Issue #106 cerrado el 09/12/2026. PRs #124 (loader), #130 (ISR), #131 (metadatos, robots y sitemap), #134 (redirects) y #144 (`llms.txt`). Las partes 2a y 2b no están aprobadas.

## Por qué

Un crawler o un LLM que no ejecuta JavaScript leía «Cargando la lectura del INA…» y no podía citar la altura. Ivan aprobó la descubribilidad. No aprobó un servidor MCP ni una app de ChatGPT.

## Decisión de arranque

Ivan, 23/11/2026 21:09 ART, textual en el issue: «Apruebo la Parte 1 de Riometrics para LLMs (descubribilidad), post-MVP después de #33».

Architect, 23/11/2026 21:12 ART: GO a ISR, con las condiciones de abajo. No hay alternativa de cron ni un almacén del último valor.

Merge y deploy solo con OK de Ivan fijado al SHA del head. Todo en $0, Vercel Hobby.

## Alcance que entra

- Rutas `/ciudad/{slug}` para las 13 ciudades de `CITIES`, con HTML completo sin JavaScript.
- Sacar `output: "export"` y compilar `/ciudad/[slug]` como ISR (`revalidate = 1800`), no como ruta dinámica `ƒ`.
- Redirect `/?ciudad=<slug>` hacia `/ciudad/<slug>` solo para slugs con página, en `vercel.json`, sin middleware. El destino no conserva `?ciudad=`.
- `robots.txt` permite todo por defecto. `sitemap.xml` lista las 13 rutas y también `/`.
- Metadatos por ciudad: title, description con «No es una alerta oficial», canonical y OG.
- JSON-LD (Place + Observation/Dataset, `dateModified`). `<` escapado como `\u003c`.
- Si el INA falla, fallback server-side a Prefectura, etiquetado como Prefectura, sin mezclar fuentes.
- `llms.txt` (PR 5 del issue, opcional): archivo estático con el aviso, las unidades, las fuentes, `/` y las 13 rutas. Entró con el PR #144. Un test lo compara con `CITIES`.

El `/` actual sigue existiendo. No se obliga a quien entra por `/` a mudarse. Quien abre `/?ciudad=<slug>` con una ciudad del catálogo sí pasa a `/ciudad/<slug>`.

Desde el 21/12/2026, el HTML de `/` también trae la altura de la ciudad por defecto. Es ISR con el mismo `revalidate = 1800` y el mismo loader que `/ciudad/{slug}`, así que muestra la misma lectura, del INA o de Prefectura. Si INA y Prefectura fallan en una renovación, sigue la última página buena. Si fallan en el build, `/` sale con el texto de carga. Con otra ciudad elegida antes, la altura de la ciudad por defecto no se muestra bajo su nombre.

Desde el PR de búsquedas (25/12/2026):

- `/` tiene título, descripción, OG y JSON-LD (`WebSite` y `Organization`) propios. Habla de los tres ríos, para no competir con `/ciudad/paso-de-la-patria`. Si en `/` se elige otra ciudad, el título sigue nombrando esa ciudad.
- Título de cada ciudad: «Altura del <Río> hoy en <Ciudad> | Riometrics».
- Todas las páginas enlazan a las 13 ciudades con links comunes («Altura del río por ciudad»). Un buscador no sigue las opciones de un `<select>`.
- `Organization` no lleva `sameAs`: no hay perfiles oficiales confirmados. Telegram no se muestra en ninguna página ni en los metadatos.

## No entra

Parte 2: Apps SDK de ChatGPT y Custom GPT. No están aprobadas. El servidor MCP, que también estaba acá, lo pidió Ivan el 21/12/2026 y está en la spec 021.

WebMCP, que Ivan pidió el 21/12/2026, está en la spec 020.

Tampoco: cambios en `server/`, en `riometrics-server` o en el cron de Telegram; sacar `'unsafe-inline'` de la CSP; un cron de rebuild; un token de Vercel en GitHub; KV, Blob u otro store del último valor; rate limiting; ciudades o umbrales que no estén en `CITIES`; pronósticos presentados como certeza; teléfonos de Defensa Civil o del Municipio.

## Condiciones de Architect (vinculantes)

1. `/ciudad/[slug]` compila como ISR, no como `ƒ`. Sin `searchParams`, `headers()`, `cookies()` ni CSP con nonce.
2. `generateStaticParams` sale de `CITIES`, con `dynamicParams = false`. Un slug desconocido es 404 sin invocar función.
3. El redirect (308) va en `vercel.json`, sin middleware, solo para ciudades con página. Otros `?ciudad=` siguen en `/?ciudad=`.
4. No se guarda un último valor aparte. Si en una revalidación fallan INA y Prefectura, el loader lanza error y se sigue sirviendo la última página buena. En el build, si están caídos, el build pasa y renderiza «sin dato», nunca una página en blanco ni `0,00 m`.
5. La URL upstream sale solo del mapa estático. Timeout de unos 8 s, tope de 2 MiB, parsers ya existentes. Un parseo fallido cuenta como fallo. No se loguean cuerpos upstream.
6. La CSP de `vercel.json` no cambia por el JSON-LD.
7. Prefectura se llama sin query string (un query da 400).
8. Costo: 13 ciudades cada 30 minutos son unas 19k invocaciones al mes, contra 1M incluidas. Con `/` como ISR son unas 20k. El riesgo que el issue nombra es el millón de requests de CDN.

El issue cierra además: el sitemap incluye `/`; el JSON-LD vive solo en `web/src/components/json-ld.tsx`, con una excepción estrecha y documentada en `text-only.test.ts`; el redirect se verifica en Preview.

## Criterios de aceptación

1. `GET /ciudad/{slug}` sin JavaScript trae altura con dos decimales, fecha y hora ART, fuente INA, tendencia con las reglas vigentes, umbrales de `CITIES`, el estado con los textos vigentes de la web, «No es una alerta oficial», derivación a Defensa Civil y al Municipio sin teléfonos, y no «Cargando la lectura del INA…».
2. Si la lectura del INA supera el umbral que el issue llama vigente (40 h, `isStaleReading`), el HTML dice «Atrasado: última lectura del DD/MM» y no la presenta como actual. Reemplazado el 02/12/2026: se usa el aviso «Dato viejo» de siempre. Prefectura sigue en 34 h, con el mismo texto y la fuente etiquetada.
3. Si el INA falla y Prefectura responde, el HTML muestra la altura de Prefectura, sin mezclar datos del INA y sin inventar tendencia. El pedido a `/api/prefectura/stations` va sin query y con timeout de 8 s.
4. Si ambos fallan en una revalidación, se lanza error, no se loguea el cuerpo, no se escribe un store, y se sirve la última página buena.
5. Si ambos fallan en el build, el build termina en 0, genera las 13 páginas con «sin dato» y «No es una alerta oficial», y nunca `0,00 m`.
6. `next build` muestra `/ciudad/[slug]` como ISR con `initialRevalidateSeconds: 1800` para los 13 slugs, no como `ƒ`.
7. `/ciudad/no-existe` responde 404 sin invocar función.
8. En Preview, `/?ciudad=paso-de-la-patria` responde 308 con `Location` `/ciudad/paso-de-la-patria` sin query. Un slug de fuera no redirige. El canonical es `https://riometrics.info/ciudad/<slug>` (hasta el PR #173, `https://riometrics.vercel.app/ciudad/<slug>`).
9. Timeout, tope de 2 MiB, parseo fallido = fallo, sin loguear cuerpos.
10. JSON-LD con `</script>` en un dato queda escapado. Metadata completa por ciudad.
11. `/robots.txt` permite todo y apunta al sitemap. El sitemap lista las 13 rutas y `/`, y ninguna ciudad inventada.
12. No cambian CSP, Referrer-Policy, `X-Content-Type-Options` ni `git.deploymentEnabled: false`. No se toca `server/` ni el cron. Sin KV, Blob ni tokens pagos.

El issue parte el trabajo en cuatro PRs obligatorios (loader, ISR, metadata, redirects) y un quinto opcional (`llms.txt`). Los cinco están mergeados.

## Preguntas abiertas

- **Cerrada (PO y Tech Lead, 02/12/2026):** se mantiene «Dato viejo» (`formatStaleWarning`) con los umbrales vigentes (40 h INA y 34 h Prefectura); no se agrega «Atrasado». El umbral de 40 h frente al README queda en la spec 001.
- `llms.txt` está en main (PR #144), pero no hay registro de quién aprobó incluirlo.
- De la parte 2, siguen sin aprobar la app de ChatGPT y el Custom GPT. No se especifican acá.
- El criterio 8 (308 sin `?ciudad=` en el destino) había que verificarlo en Preview. Los PRs #134 y #144 lo dejaron pendiente y no hay registro de que se haya hecho. El destino lleva `?ciudad=` vacío, y que Vercel lo saque no está documentado.
