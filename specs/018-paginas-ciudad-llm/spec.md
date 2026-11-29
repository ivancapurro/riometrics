# 018 Páginas por ciudad para que un LLM las pueda citar

Estado: aprobada solo la parte 1. Issue #106 abierto. No se implementa: está bloqueada por #33 y el propio issue la deja post-MVP, después de #33. El stop de los issues del 28/11 también aplica.

## Por qué

Un crawler o un LLM que no ejecuta JavaScript hoy lee «Cargando la lectura del INA…» y no puede citar la altura. Ivan aprobó la descubribilidad. No aprobó un servidor MCP ni una app de ChatGPT.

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
- `llms.txt` es opcional (PR 5 del issue) y no está decidido.

El `/` actual sigue existiendo. No se obliga a quien entra por `/` a mudarse.

## No entra

Parte 2: servidor MCP, Apps SDK de ChatGPT, Custom GPT. Esas partes no están aprobadas.

Tampoco: cambios en `server/`, en `riometrics-server` o en el cron de Telegram; sacar `'unsafe-inline'` de la CSP; un cron de rebuild; un token de Vercel en GitHub; KV, Blob u otro store del último valor; rate limiting; ciudades o umbrales que no estén en `CITIES`; pronósticos presentados como certeza; teléfonos de Defensa Civil o del Municipio.

## Condiciones de Architect (vinculantes)

1. `/ciudad/[slug]` compila como ISR, no como `ƒ`. Sin `searchParams`, `headers()`, `cookies()` ni CSP con nonce.
2. `generateStaticParams` sale de `CITIES`, con `dynamicParams = false`. Un slug desconocido es 404 sin invocar función.
3. El redirect va en `vercel.json`, sin middleware, solo para ciudades con página. Otros `?ciudad=` siguen en `/?ciudad=`.
4. No se guarda un último valor aparte. Si en una revalidación fallan INA y Prefectura, el loader lanza error y se sigue sirviendo la última página buena. En el build, si están caídos, el build pasa y renderiza «sin dato», nunca una página en blanco ni `0,00 m`.
5. La URL upstream sale solo del mapa estático. Timeout de unos 8 s, tope de 2 MiB, parsers ya existentes. Un parseo fallido cuenta como fallo. No se loguean cuerpos upstream.
6. La CSP de `vercel.json` no cambia por el JSON-LD.
7. Prefectura se llama sin query string (un query da 400).
8. Costo: 13 ciudades cada 30 minutos son unas 19k invocaciones al mes, contra 1M incluidas. El riesgo que el issue nombra es el millón de requests de CDN.

El issue cierra además: el sitemap incluye `/`; el JSON-LD vive solo en `web/src/components/json-ld.tsx`, con una excepción estrecha y documentada en `text-only.test.ts`; el redirect se verifica en Preview.

## Criterios de aceptación

1. `GET /ciudad/{slug}` sin JavaScript trae altura con dos decimales, fecha y hora ART, fuente INA, tendencia con las reglas vigentes, umbrales de `CITIES`, el estado con los textos vigentes de la web, «No es una alerta oficial», derivación a Defensa Civil y al Municipio sin teléfonos, y no «Cargando la lectura del INA…».
2. Si la lectura del INA supera el umbral que el issue llama vigente (40 h, `isStaleReading`), el HTML dice «Atrasado: última lectura del DD/MM» y no la presenta como actual. Prefectura sigue en 34 h, con el mismo texto y la fuente etiquetada.
3. Si el INA falla y Prefectura responde, el HTML muestra la altura de Prefectura, sin mezclar datos del INA y sin inventar tendencia. El pedido a `/api/prefectura/stations` va sin query y con timeout de 8 s.
4. Si ambos fallan en una revalidación, se lanza error, no se loguea el cuerpo, no se escribe un store, y se sirve la última página buena.
5. Si ambos fallan en el build, el build termina en 0, genera las 13 páginas con «sin dato» y «No es una alerta oficial», y nunca `0,00 m`.
6. `next build` muestra `/ciudad/[slug]` como ISR con `initialRevalidateSeconds: 1800` para los 13 slugs, no como `ƒ`.
7. `/ciudad/no-existe` responde 404 sin invocar función.
8. En Preview, `/?ciudad=paso-de-la-patria` responde 308 con `Location` `/ciudad/paso-de-la-patria` sin query. Un slug de fuera no redirige. El canonical es `https://riometrics.vercel.app/ciudad/<slug>`.
9. Timeout, tope de 2 MiB, parseo fallido = fallo, sin loguear cuerpos.
10. JSON-LD con `</script>` en un dato queda escapado. Metadata completa por ciudad.
11. `/robots.txt` permite todo y apunta al sitemap. El sitemap lista las 13 rutas y `/`, y ninguna ciudad inventada.
12. No cambian CSP, Referrer-Policy, `X-Content-Type-Options` ni `git.deploymentEnabled: false`. No se toca `server/` ni el cron. Sin KV, Blob ni tokens pagos.

El issue parte el trabajo en cuatro PRs obligatorios (loader, ISR, metadata, redirects) y un quinto opcional (`llms.txt`). Esos cortes son del issue; no se arrancan ahora.

## Preguntas abiertas

- El copy «Atrasado: última lectura del DD/MM» no es el del README (`Dato viejo: …`). El issue lo pide como texto de PO y a la vez dice no cambiar la regla de horas. No hay una decisión que unifique el copy. El umbral de 40 h choca con el README y con el comentario de PO de #12; está en la spec 001.
- `llms.txt` no está incluido ni excluido.
- Las partes 2a y 2b no están aprobadas. No se especifican acá.
- Sigue bloqueada por #33, que no está cerrada. El issue dice que la implementación arranca desde el `main` de después de #33. El plan se escribió contra `ba3f24f`.
