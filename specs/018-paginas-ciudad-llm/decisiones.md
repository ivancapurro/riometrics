# 018 Páginas para LLMs: decisiones

## El servidor MCP sí (Ivan, 21/12/2026 22:44 ART)

Textual: «me gusta lo de chatgpt y claude» y «hagamos ambos». Cambia la decisión del 23/11/2026 de más abajo solo para el servidor MCP. Está en la spec 021.

## Parte 1 sí, partes 2 no (Ivan, 23/11/2026 21:09 ART)

Textual en #106: «Apruebo la Parte 1 de Riometrics para LLMs (descubribilidad), post-MVP después de #33». El mismo párrafo dice que 2a y 2b (MCP / app de ChatGPT) no están aprobadas.

## GO a ISR (Architect, 23/11/2026 21:12 ART)

Condiciones vinculantes, copiadas en `spec.md`. No hay cron de rebuild ni store del último valor. El issue no pega un comentario aparte: lo dice el body.

## Merge

Solo con OK de Ivan fijado al SHA del head. El deploy pide un OK aparte, también fijado al SHA. Eso coincide con `AGENTS.md` y no es una regla nueva.

## PR 1: loader del snapshot (Product Owner y Tech Lead, 02/12/2026 03:29 ART; arranque aprobado por Ivan el 01/12/2026)

1. **Fuente principal (#110).** Fetch en paralelo de INA y Prefectura y selección con `resolvePrimaryRiverView` / `selectPrimarySource` (Prefectura gana si tiene >= 3 h más reciente o si INA falla / no tiene datos; con < 3 h gana INA).
2. **Tendencia con Prefectura (#111).** Se reutiliza `buildPrefecturaPageView`: tendencia propia válida de Prefectura más la línea de tendencia del INA si respondió; si el INA falló, solo la de Prefectura (nunca inventada).
3. **Copy de lectura vieja.** Se mantiene «Dato viejo» (`formatStaleWarning`) con los umbrales vigentes (40 h INA, 34 h Prefectura). No se agrega «Atrasado».
4. **Marcador `(ART)`.** `formatInaSourceLine` y `formatPrefecturaSourceLine` agregan ` (ART)` cuando la línea incluye hora (`INA · DD/MM HH:MM (ART)` y `Prefectura Naval · DD/MM HH:MM (ART)`), manteniendo «Prefectura Naval». Si el INA solo tiene fecha, no lleva marcador. Aplica también a `/`.
5. **Línea separada de Prefectura.** Cuando gana INA, el snapshot incluye la línea de `loadPrefectura` igual que `/` (lectura lista o «Prefectura: sin dato», y `null` sin estación); cuando gana Prefectura, es `null`.
6. **Copy «sin dato» y timeout del INA.** El fallback de build sin lecturas usa «Sin dato». El INA conserva el reintento único de red existente, con 8 s por intento (`SERVER_FETCH_TIMEOUT_MS`).

## PRs 2 a 5 (del 03 al 09/12/2026)

- **#130** (merge `a10eb1d`, 03/12): ISR y `/ciudad/{slug}`.
- **#131** (merge `c02d58c`, 03/12): metadatos, JSON-LD, robots y sitemap.
- **#134** (merge `f29f5c8`, 04/12): 13 redirects permanentes, uno por ciudad.
- **#144** (merge `3fc38fc`, 09/12): `llms.txt`, y cierra #106.

Siguen los criterios ya aprobados. Ninguno cita un OK nuevo de Ivan, tampoco el de `llms.txt`, que la spec dejaba sin decidir.

## `/` trae la altura en el HTML (Ivan, 21/12/2026 21:57 ART)

Pedido directo de Ivan, sin issue. Sale de revisar la web con las guías Modern Web Guidance de Chrome: `/` mostraba «Cargando la lectura del INA…» hasta que respondían los pedidos del navegador. Ante la propuesta, Ivan eligió «Abrir el PR», y a las 22:02 pidió que «los datos de las alturas sean consistentes en todos lados».

- `/` pasa de estática a ISR, con el loader de `/ciudad/{slug}`. No hay una segunda regla para elegir la lectura.
- NOAA se vuelve a leer en cada renovación de `/` (spec 014).
- El mismo PR cambia el calendario (spec 008), el mapa (spec 019), los textos (spec 013) y el gráfico (spec 004).

## Aparecer en Google (Ivan, 25/12/2026 20:47 ART)

Pedido directo de Ivan, sin issue: «Objetivo: que el sitio aparezca en Google», con título y descripción claros en cada página y datos estructurados. Pidió no inventar URLs ni datos.

- Títulos y descripciones nuevos en `/` y en las 13 ciudades. Las frases son una propuesta: Ivan todavía no dio la lista de búsquedas.
- Links a las 13 ciudades en todas las páginas.
- Sin hreflang: hay un solo idioma.
- Sin `sameAs`: no hay perfiles oficiales confirmados.
- Nada de Telegram a la vista en el sitio: ni links, ni textos, ni datos estructurados (Ivan, 25/12/2026 20:57 ART: «no quiero que se vea nada telegram related»). Sacar el código de Telegram va en otro PR.
