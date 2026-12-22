# Arquitectura

riometrics es la app Next.js App Router de `web/`. `web/next.config.ts` no usa `output: "export"`: `next build` genera el build ISR en `web/.next`. Las rutas de página son `/` (`web/src/app/page.tsx`, ISR con `revalidate = 1800`) y `/ciudad/[slug]` (`web/src/app/ciudad/[slug]/page.tsx`, ISR con `revalidate = 1800` para las 13 ciudades de `CITIES` y `dynamicParams = false`). Aparte está `/mcp`, el servidor MCP. En `web/` no hay variables de entorno ni secretos. `server/` es el proyecto `riometrics-server`: Prefectura y el cron de Telegram.

## Lectura del INA

`RiverLive` (`web/src/components/river-live.tsx`) corre en el navegador. Pide el texto con `fetchInaText` (`web/src/lib/ina-fetch.ts`), con la URL de la ciudad elegida.

La URL es la serie de la ciudad: `https://alerta.ina.gob.ar/a5/obs/puntual/series/{seriesId}/observaciones`, con `timestart` y `timeend` de los últimos 90 días de calendario ART (`OBSERVATIONS_LOOKBACK_DAYS` en `web/src/lib/constants.ts`, armada en `web/src/lib/ina-urls.ts`). El id sale de `CITIES`. Tiene que ser `https`. El GET manda `credentials: "omit"`, `referrerPolicy: "no-referrer"` y `accept: application/json`.

El tope del cuerpo es `INA_MAX_BYTES`: 2 MiB (`2 * 1024 * 1024` en `web/src/lib/constants.ts`). `readCappedBytes` (`web/src/lib/read-capped-body.ts`) lo aplica así:

- Si `Content-Length` es un entero mayor que el tope, cancela el body y tira `InaBodyTooLargeError`, sin leer el JSON.
- Si hay stream, suma los chunks. Al pasar el tope, cancela el reader y tira el mismo error.
- Si no hay stream, lee el buffer y lo rechaza si pasa el tope.

Después `decodeUtf8` exige UTF-8. Si no lo es, `InaPayloadError`.

El timeout es `INA_TIMEOUT_MS`: 15 segundos (`INA_TIMEOUT_SECONDS = 15` en `web/src/lib/constants.ts`). Un `AbortSignal` corta la lectura. Si vence, es `InaTimeoutError`.

`INA_NETWORK_RETRIES` es 1: un intento más después de un fallo de red o de un timeout. No se reintenta un HTTP que no sea ok, un cuerpo por encima del tope, ni un payload inválido. Si quien llama ya abortó, no hay otro intento.

## Altura en el HTML de `/`

`web/src/app/page.tsx` usa el mismo `loadCitySnapshot` que `/ciudad/[slug]`, con la ciudad por defecto. Elige entre INA y Prefectura con la misma regla que el navegador (`resolvePrimaryRiverView`), así que la altura del HTML es la lectura con la que arranca `RiverBoard`. El snapshot se usa solo si la ciudad que se muestra es la suya: con otra ciudad guardada en `localStorage`, el tablero arranca cargando. Si INA y Prefectura fallan en una renovación, el loader lanza un error y Vercel sigue sirviendo la última página buena. Si fallan en el build, `/` sale con el texto de carga.

## Lectura de NOAA en el servidor

La tarjeta de El Niño / La Niña se arma en el servidor, no en el navegador. `web/src/app/page.tsx` es un server component async que llama a `loadEnsoCard` (`web/src/lib/load-enso-card.ts`) con el `fetch` de Node. Lee dos páginas públicas de NOAA: el aviso (`NOAA_ENSO_DISCUSSION_URL`) y el RONI (`NOAA_RONI_URL`), con timeout de `NOAA_TIMEOUT_MS`. El resultado va como prop a `CityPage`, así que el HTML ya trae la tarjeta.

NOAA no se consulta desde el navegador, así que no entra en `connect-src`. Ninguna URL de NOAA queda en el export.

Si el aviso falla (red, HTTP, estado desconocido o fecha que no se encuentra), no hay tarjeta y la página sigue. Si solo falla el RONI, la tarjeta sale sin la palabra de la fuerza. Si falta el porcentaje o la fecha de la próxima discusión, sale sin esa línea. Cada falla se loguea con `console.warn`.

La tarjeta se actualiza cuando la página se regenera, cada 30 minutos como mucho. Los fixtures de los tests están en `web/src/test/fixtures/noaa-*-2026-11-04.*`; ningún test llama a NOAA.

## Hoy contra otros años

Solo Paso de la Patria. `RiverComparison` (`web/src/components/river-comparison.tsx`) recibe la altura actual de la página (ver «Lectura actual compartida») para la fila de hoy y la barra de 2026, y le pide al INA, con el mismo `fetchInaText` que el gráfico:

- un día por año (`seriesDayUrl`: `timestart` y `timeend` iguales) para 1983, 1992, 1998, 2014 y 2023
- la serie reciente (`seriesObservationsUrl`, 90 días) solo con un día pasado elegido, o si la página no tiene lectura actual

No pide la serie completa. Si la lectura actual no es de hoy, compara esa y dice de qué día y de qué fuente es. Si el INA no responde, el ranking sigue (es un JSON), los años dicen `Sin dato del INA` y la fila de hoy muestra la lectura de Prefectura; sin Prefectura, dice `Sin dato del INA`. La fuente al pie suma `última lectura: Prefectura Naval Argentina` y la barra de 2026 dice `lectura de Prefectura Naval` cuando la altura sale de ahí.

Los picos están en `web/src/lib/annual-peaks.json`. Los regenera `web/scripts/annual-peaks.mjs` desde la serie 18; el build no lo corre. 1956 y 1987 van marcados incompletos. La nota del cero de la escala se renderiza con el ranking. Esos pedidos van a `https://alerta.ina.gob.ar`.

## Lluvia prevista

La tarjeta «Lluvia prevista (7 días)» corre en el navegador, para un solo punto: Paso de la Patria, Corrientes (latitud -27.3172, longitud -58.5725). Hace un GET a `https://api.open-meteo.com/v1/forecast` con `daily=precipitation_sum`, `forecast_days=7` y `timezone=America/Argentina/Buenos_Aires`. No hay key. No convierte los milímetros en altura del río.

Si el pedido falla, la tarjeta dice `Sin pronóstico de lluvia` y el resto de la página no cambia. Al lado de los días está la atribución a Open-Meteo (CC BY 4.0).

## Prefectura

La carga de Prefectura corre en el navegador para las ciudades de la lista permitida con estación de Prefectura. Hace un único GET a `https://riometrics-server.vercel.app/api/prefectura/stations` de forma independiente del INA, con un timeout de 8 s, y elige la estación de la ciudad actual. Cada estación expone además `variation_m` y `period_h` (`number | null`) de forma aditiva y retrocompatible para la tendencia.

La lectura principal entre INA y Prefectura la decide la regla de selección: gana la más nueva, y ante una diferencia menor a 3 h gana el INA (con 3 h o más de ventaja gana Prefectura). Cuando Prefectura es principal (también si el INA no tiene lectura o falla sin última lectura guardada), la altura, el color, el estado de alerta y el aviso `Dato viejo` (> 34 h) salen de Prefectura, debajo del estado se muestra `Prefectura Naval · DD/MM HH:MM`, se muestra la tendencia de Prefectura (`Crece/Baja X,XX m en N h` o `Sin cambios en N h`) si ambos campos son válidos, se mantiene la tendencia diaria del INA cuando existe y se oculta la línea aparte de Prefectura. Cuando el INA es principal, debajo del estado se muestra `INA · DD/MM HH:MM` (o `INA · DD/MM`), la línea aparte muestra Prefectura (`Prefectura: dato viejo (DD/MM)` si supera 34 h) y si ocurre cualquier fallo (ciudad ausente en `stations`, red, timeout, CORS, HTTP o formato inválido) degrada a `Prefectura: sin dato` sin romper la lectura del INA ni agregar avisos extra. Si la ciudad no está en la lista permitida, no se muestra la línea ni se hace el pedido. El gráfico diario es la serie del INA más la lectura actual como último punto. Aparte, las ciudades de la lista permitida muestran otro bloque titulado `Prefectura Naval, lecturas puntuales`, con selector de `7 días` o `30 días`. Lo alimenta `GET /api/prefectura/history`, no comparte eje ni serie con el INA y degrada a `Sin historial de Prefectura por ahora.` si falla.

### Lectura actual compartida

`RiverLive` resuelve la lectura principal y la informa a `RiverBoard`, que la guarda con `useCurrentReading` y se la pasa a los demás paneles como `CurrentReadingState` (`web/src/lib/current-reading.ts`). Ningún panel elige su propia altura actual: el gráfico diario, «Hoy contra otros años», la barra de 2026 y la ciudad de la página en el mapa muestran esa. Mientras carga, la comparación espera. Una altura recordada de una visita anterior (con el aviso de que el INA no responde) no cuenta como lectura actual. Los días pasados y los años históricos salen del INA. Elegir hoy en el calendario vuelve a la lectura actual.

## Consultas para LLMs (WebMCP)

`RiverBoard` llama a `useWebMcpTools` (`web/src/components/use-webmcp-tools.ts`). Si el navegador tiene `document.modelContext`, registra las cuatro consultas de `RIVER_QUERIES` (`web/src/lib/river-queries.ts`) con un `AbortSignal`, y las saca al desmontarse. Sin esa API no hace nada.

Registrar no pide datos. Cuando un asistente llama a una consulta:

- Si pregunta por la ciudad de la página, la altura y los puertos salen de lo que la página ya cargó. `RiverLive` deja su vista en una ref de `RiverBoard`, así que no hay otro render.
- Si pregunta por otra ciudad, o la página todavía carga, se usan `loadCitySnapshot` y `loadPrefectura`.
- El historial y la tendencia del INA se piden en cada consulta, con `loadRiverHistory` y `loadRiverForecast`.

Los pedidos van a orígenes que ya están en `connect-src`. `web/src/lib/river-query-answers.ts` arma las respuestas sin usar el navegador. El contrato está en `specs/020-webmcp/spec.md`.

`RootLayout` escribe una etiqueta `origin-trial` por cada valor de `ORIGIN_TRIAL_REGISTRATIONS`.

## Mapa de estaciones del INA

`riometrics-server` expone `GET /api/ina/stations`, que consulta al INA (`estaciones?tabla=alturas_prefe&format=geojson` y `observaciones` de los últimos 7 días en una sola llamada) con timeout de 8 s, tope de 2 MiB, validación de allowlist (10 estaciones), bounding box y umbrales/lecturas, y responde JSON cacheado (`Cache-Control: public, s-maxage=3600`). En `web/`, la sección «Cómo viene el río arriba» consulta ese endpoint y carga MapLibre GL con el estilo Positron de OpenFreeMap en diferido (`IntersectionObserver` + `import()` dinámico), manteniendo siempre debajo la lista accesible en texto como fallback. El mapa usa `cooperativeGestures`: un dedo o la rueda sola mueven la página, y el mapa pide dos dedos, o Ctrl (⌘ en Mac) y la rueda. Sus textos están en español (`STATIONS_MAP_LOCALE`). La ciudad de la página muestra la lectura actual compartida; si es de Prefectura, lo dicen el pie y el globo del punto. Las otras estaciones muestran la del INA.


## Servidor MCP

`web/src/app/mcp/route.ts` es la única ruta de servidor de `web/`. Atiende `POST /mcp` para que ChatGPT, Claude u otro cliente MCP consulte el río sin abrir la página. Usa `@modelcontextprotocol/server`, sin sesión: cada pedido arma un servidor nuevo y termina con su respuesta.

- `river-mcp-server.ts` (en `web/src/lib/mcp/`) registra las consultas de `RIVER_QUERIES`, las mismas de WebMCP, con `ciudad` obligatoria. Al no haber página abierta, siempre van a las fuentes con los loaders de la web, así que la altura sale de la misma regla.
- `upstream-cache.ts` guarda en memoria, por instancia, la respuesta de cada URL durante 5 minutos desde que la pidió y junta los pedidos simultáneos con `shared-request.ts`: cada pregunta puede irse sin cortar a las otras, y el pedido se corta cuando no lo espera nadie. La excepción es quedarse sin tiempo: a los 8 s de una pregunta el pedido falla para todas, y comparten el segundo intento. Nunca entrega una vencida. Después de dos fallas seguidas, la fuente descansa 30 segundos.
- `river-card-answer.ts` suma la tarjeta a `consultar_altura_actual`. Pide el historial a la par, lo espera hasta 3 s después de la altura y arma con `river-card.ts` y `river-card-chart.ts` los textos y las posiciones del gráfico. Si algo de eso falla, la altura sale igual. El historial que no llegó a tiempo termina con `after()`, después de la respuesta, y queda para la pregunta siguiente. Si no hay altura, se cancela. La altura y el historial comparten una sola lectura de la altura actual.
- `river-card-resource.ts` registra el documento de la tarjeta y `river-card-document.ts` lo arma con `card/card.css`, `card/card.js` y dos letras de `src/fonts`. Los lee del disco, así que `next.config.ts` los suma a la función `/mcp`. `card.js` corre en el marco del chat: solo ubica lo que recibe.
- `mcp-endpoint.ts` pone el tope de 16 KiB, revisa el `Origin` y no deja abrir streams.

GET y DELETE responden 405. La función corta a los 30 segundos. No hay variables de entorno, almacenamiento ni permisos de CORS. El contrato y los límites están en `specs/021-servidor-mcp/spec.md`.

## Avisos por Telegram

El cron vive en el proyecto de Vercel `riometrics-server` (directorio `server/`), el mismo de Prefectura. No hay un proyecto `riometrics-api`. `server/vercel.json` tiene un solo cron, `0 17 * * *`, hacia `GET /api/cron/telegram`. Esa hora es 14:00–14:59 ART. `git.deploymentEnabled` sigue en `false`.

El endpoint exige `Authorization: Bearer` con `CRON_SECRET`, comparado en tiempo constante. Otro método responde 405. Las respuestas llevan `Cache-Control: no-store`.

Cada corrida lee la serie 18 del INA con una copia del parser de `web/src/lib` en `server/src/ina`. La página no cambia. Si el INA no publicó una lectura nueva, no sale aviso. Primero se guarda el estado y después se publica (at-most-once): si falla el guardado en Blob responde 502 sin llamar a Telegram y se reintenta en la próxima corrida; si falla Telegram responde 502 con el estado ya guardado para no duplicar avisos. Para evitar duplicados si se superponen dos corridas, la escritura en Blob es condicional (`ifMatch` con el ETag leído, o `allowOverwrite: false` en la primera escritura). Ante un conflicto de ETag, la corrida perdedora frena sin publicar, loguea un aviso y responde 200 con lo enviado hasta ese momento.

El estado es un solo JSON en un Vercel Blob privado (`access: private`). El store está vinculado solo a `riometrics-server`, no al proyecto de la página. El adaptador está en `server/src/telegram/blob-state-store.ts`; los tests usan uno en memoria. Se escribe solo cuando el estado cambia.

Los secretos los carga Ivan, solo en el entorno Production de `riometrics-server`, nunca en Preview y nunca en el repo:

- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_CHANNEL_ID`
- `CRON_SECRET`
- `TELEGRAM_PRIVATE_CHAT_ID` (el chat privado de los avisos internos; sin ella no se compara INA con Prefectura)
- `BLOB_READ_WRITE_TOKEN` (lo inyecta Vercel al vincular el Blob store)

La descripción del canal: «Avisos automáticos de la altura del río Paraná en Paso de la Patria con datos del INA. No es una alerta oficial.»

## Headers

`web/vercel.json` manda estos headers a `/(.*)`:

- `Content-Security-Policy`: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self' https://tiles.openfreemap.org; worker-src 'self' blob:; connect-src https://alerta.ina.gob.ar https://api.open-meteo.com https://riometrics-server.vercel.app https://tiles.openfreemap.org; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'none'`
- `Referrer-Policy`: `no-referrer`
- `X-Content-Type-Options`: `nosniff`

En un Preview se suma `X-Robots-Tag: noindex`, desde `web/next.config.ts`.

El deploy en Vercel Hobby está en [deploy-vercel.md](deploy-vercel.md).

## Riesgo aceptado

`script-src` incluye `'unsafe-inline'` porque el `index.html` de este export trae scripts inline de Next (`__next_f` y el bootstrap de los chunks). Los controles que lo dejan así:

- sin sinks de HTML, fijado por Biome (`noDangerouslySetInnerHtml`) y por `web/src/lib/text-only.test.ts`
- render de texto, no de HTML
- el único dato del usuario es el slug de `?ciudad=`. Se busca en `CITIES` y nunca se renderiza como texto libre; un valor que no está en el catálogo cae al defecto
- en `localStorage` quedan dos claves sin datos del usuario: la ciudad elegida (`riometrics.ciudad`) y la última lectura válida de cada ciudad (`riometrics.ultimas-lecturas`, altura, fecha y niveles). Al leer se validan contra el catálogo y los rangos; un valor inválido se descarta
- el contenido es estático o prerenderizado por ISR (`/` y 13 ciudades cada 30 min son ~20.160 invocaciones/mes, ~2 % del cupo de 1 M en Hobby; el riesgo real es el límite de 1 M de requests al CDN)
- `connect-src` tiene cuatro orígenes: `https://alerta.ina.gob.ar`, `https://api.open-meteo.com`, `https://riometrics-server.vercel.app` y `https://tiles.openfreemap.org`
- `form-action 'none'` y `object-src 'none'`

El backlog es una meta CSP con hashes por página, generados en un paso de postbuild. Este deploy no lo hace. La CSP no se abre para el Toolbar.

## Historial de Prefectura, Neon e ingest

- **Base de datos:** Neon Free sin medio de pago cargado, tabla `prefectura_readings` con clave primaria `(station_slug, observed_at)` y retención de 12 meses podada en cada ingesta desde `server/db/migrations/0001_prefectura_readings.sql`.
- **Ingesta privada:** `server/api/prefectura/ingest.ts` corre cada 2 h con Vercel Schedule `prefectura-ingest`, expresión `0 */2 * * *` en `America/Argentina/Buenos_Aires`, jitter 15 y trigger `schedule/v1beta` en `gru1`. Lee `PREFECTURA_DB_WRITE_URL` en cada request, valida fail-closed y rechaza con 400 un pedido sin `ce-type: com.vercel.schedule.v1beta`. Inserta con `ON CONFLICT DO UPDATE`, que solo completa variación, estado y niveles que estaban vacíos: la altura y la hora de una lectura no se pisan. Ese `UPDATE` necesita el permiso de `server/db/roles/0002_prefectura_ingest_fill_levels.sql`.
- **Lectura pública:** `GET /api/prefectura/history` en `server/api/prefectura/history.ts` valida `station` contra `PREFECTURA_STATION_ALLOWLIST` y `days` en `7` o `30`. Consulta con parámetros usando `PREFECTURA_DB_READ_URL` y responde con `Cache-Control: public, s-maxage=600, stale-while-revalidate=600` y `Access-Control-Allow-Origin: *` sin `Vary`. Los datos son públicos y van sin credenciales; con `Vary: Origin`, cada valor nuevo de `Origin` saltaba la caché del CDN y llegaba a Neon. Lo mismo vale para `/api/prefectura`, `/api/prefectura/stations` y `/api/ina/stations`.

## Dominio

Producción es `https://riometrics.info`. Está en `SITE_ORIGIN` (`web/src/lib/constants.ts`), de donde salen los canónicos, el sitemap, `robots.txt`, el JSON-LD y el campo `pagina` de las consultas. `web/public/llms.txt` y `PRODUCTION_ALIAS` en `redeploy-diario.yml` lo repiten, y un test compara cada uno con `SITE_ORIGIN`.

Dev es `https://riometrics.vercel.app`, un deployment Preview de la rama `dev`. `web/next.config.ts` agrega `X-Robots-Tag: noindex` cuando `VERCEL_ENV` es `preview`, porque Vercel no lo pone en un dominio asignado a una rama. Los canónicos de dev apuntan a producción.

Cómo se publica cada uno está en [OPERATIONS.md](OPERATIONS.md#producción-y-dev).
