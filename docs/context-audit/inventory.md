# Inventario de contexto para agentes (Fase 1)

- **Fecha:** 2026-12-04
- **Worktree / rama:** `chore/context-audit-inventory` (`f29f5c833520b3bad9134240ca6dcf4ebdc95ef0`)
- **Alcance:** Solo Fase 1 (inventario y clasificación). No se borró, movió, acortó ni convirtió ningún archivo existente. La Fase 2 (al final) sí podó el árbol; los totales de este documento corresponden a la medición de Fase 1 previa a la poda.
- **Nota de alcance en `.cursor/`:** Solo existen `.cursor/skills/frontend-design/SKILL.md` y `.cursor/skills/frontend-design/LICENSE.txt`. No existe `.cursor/rules` en `main`. (retirado en la Fase 2)
- **Nota de alcance en `.agents/skills/`:** Todos los archivos pertenecen al paquete de terceros `modern-web-guidance` (210 archivos). (retirado en la Fase 2)

## Método de clasificación y conteo de bytes

Cada archivo de texto leído por agentes se descompone en afirmaciones atómicas (o secciones `##` en `modern-web-guidance`) clasificadas en exactamente una categoría:

- **(a) Duplica código o tipos del repo:** constantes, tipos TypeScript, esquemas SQL, headers o comportamiento ya implementado en `web/`, `server/` o `.github/`. Son candidatos a podar en una fase posterior, no en esta. El solapamiento doc-vs-doc se anota como observación, nunca como clase (a).
- **(b) Verificable automáticamente:** reglas comprobables por lint (Biome), `tsc`, tests unitarios/integración (Vitest) o CI. Incluye la propuesta de check y su ubicación.
- **(c) Juicio humano no automatizable:** voz de producto, gusto de diseño, políticas operativas que requieren a Ivan, decisiones históricas y texto legal.

**Asignación exacta de bytes UTF-8:** para cada archivo se asignan los encabezados, líneas en blanco y conectores al bloque o afirmación que introducen, de modo que `bytes(a) + bytes(b) + bytes(c) == tamaño del archivo` en todos los casos.

## Totales globales

| Clase | Bytes | % del total |
|---|---:|---:|
| (a) Duplica código o tipos | 32.734 | 1.52% |
| (b) Verificable automáticamente | 188.885 | 8.78% |
| (c) Juicio humano | 1.930.630 | 89.70% |
| **Total (302 archivos)** | **2.152.249** | **100.00%** |

## Totales por grupo

| Grupo | Archivos | Bytes | % total | (a) Bytes | (b) Bytes | (c) Bytes |
|---|---:|---:|---:|---:|---:|---:|
| AGENTS / CLAUDE | 2 | 7.322 | 0.34% | 477 | 1.004 | 5.841 |
| .cursor | 2 | 19.564 | 0.91% | 0 | 0 | 19.564 |
| docs (arquitectura / ops / adr) | 4 | 48.645 | 2.26% | 21.778 | 2.086 | 24.781 |
| specs | 84 | 94.729 | 4.40% | 10.479 | 13.956 | 70.294 |
| .agents/skills (modern-web-guidance) | 210 | 1.981.989 | 92.09% | 0 | 171.839 | 1.810.150 |

## Top 5 archivos más pesados

| # | Archivo | Bytes | (a) | (b) | (c) |
|---:|---|---:|---:|---:|---:|
| 1 | `.agents/skills/modern-web-guidance/guides/accessibility/accessibility.md` | 51.700 | 0 | 10.024 | 41.676 |
| 2 | `.agents/skills/modern-web-guidance/guides/ui-components/stack-drill-down.md` | 37.348 | 0 | 0 | 37.348 |
| 3 | `.agents/skills/modern-web-guidance/guides/ui-behaviors/swipe-to-remove.md` | 34.703 | 0 | 0 | 34.703 |
| 4 | `.agents/skills/modern-web-guidance/guides/ui-components/menu.md` | 31.801 | 0 | 0 | 31.801 |
| 5 | `.agents/skills/modern-web-guidance/guides/security/security.md` | 30.035 | 0 | 0 | 30.035 |

## Detalle por grupo y archivo

### AGENTS / CLAUDE (2 archivos, 7.322 bytes)

#### `AGENTS.md` — 7.311 B (a: 477, b: 1.004, c: 5.830)

- **(b) [568 B, L1–L13]:** Reglas `Async / await` (sin promesas flotantes, `return await` en `try/catch`, sin `.then()`). Check: reglas `noFloatingPromises` / `typescript-eslint` en `web/` y `server/`.
- **(c) [170 B, L14–L19]:** Principios `Clean Code and SOLID` y referencia a `.cursor/skills/frontend-design/`.
- **(c) [169 B, L20–L26]:** Política de `Review gate` (Tech Lead, Architect, CI verde, OK explícito de Ivan).
- **(b) [83 B, L27–L29]:** Checklist PR ítem 1 (`Async`). Check: `biome check` / `tsc --noEmit` en `web/` y `server/`.
- **(c) [505 B, L30–L34]:** Checklist PR ítems 2–6 (SRP ~20 líneas, DIP, OCP/ISP, máx. 3 parámetros, nombres claros).
- **(b) [84 B, L35–L35]:** Checklist PR ítem 7 (`Noise`: sin duplicación, código muerto ni comentado). Check: Biome `noUnusedVariables`/`noUnusedImports` en `web/` y `server/`.
- **(c) [66 B, L36–L36]:** Checklist PR ítem 8 (errores específicos y `AbortSignal`).
- **(b) [116 B, L37–L37]:** Checklist PR ítem 9 (AAA, builders, sin `any` sin justificación). Check: Biome `noExplicitAny` en `web/biome.json` y `server/biome.json`.
- **(c) [249 B, L38–L40]:** Checklist PR ítem 10 (alcance y conteo de tests).
- **(c) [357 B, L41–L49]:** Reglas `Context and tokens` (economía de lectura, subagentes, respuestas cortas).
- **(a) [477 B, L50–L68]:** Comandos de `Build and test` y resumen de CI. Duplica `web/package.json` (`engines.node`, `scripts`), `server/package.json`, `web/vitest.config.ts` y `.github/workflows/ci.yml`.
- **(c) [122 B, L69–L72]:** Convenciones de worktree, borrado de rama y deploy manual.
- **(b) [153 B, L73–L73]:** Prohibición de commitear secretos, tokens o `.env`. Check: job `gitleaks` en `.github/workflows/ci.yml` y `web/.gitignore`.
- **(c) [4.192 B, L74–L129]:** Políticas de `$0`, cuenta `ivancapurro`, OK por SHA, `Flujo de trabajo` (Project #3), `Session-start routine`, `Change-tracking routine` y `Spec-driven workflow`.

#### `CLAUDE.md` — 11 B (a: 0, b: 0, c: 11)

- **(c) [11 B, L1–L1]:** Puntero de entrada `@AGENTS.md` para Claude Code.

### .cursor (2 archivos, 19.564 bytes)

#### `.cursor/skills/frontend-design/LICENSE.txt` — 10.174 B (a: 0, b: 0, c: 10.174)

- **(c) [10.174 B, L1–L177]:** Texto legal completo de la licencia Apache 2.0.

#### `.cursor/skills/frontend-design/SKILL.md` — 9.390 B (a: 0, b: 0, c: 9.390)

- **(c) [725 B, L1–L10]:** Frontmatter e introducción de rol de estudio de diseño.
- **(c) [732 B, L11–L14]:** Anclaje visual al dominio y audiencia del brief.
- **(c) [2.662 B, L15–L35]:** Principios de diseño: hero, tipografía, longitud de línea <80 caracteres, evitar tells de IA, estructura visual, motion y copy.
- **(c) [2.938 B, L36–L56]:** Proceso en dos pasadas (tokens, wireframes ASCII, revisión contra defaults genéricos) y cuidado de especificidad CSS.
- **(c) [793 B, L57–L60]:** Moderación, autocrítica con capturas y piso de calidad responsive/accesible.
- **(c) [1.540 B, L61–L71]:** Criterio de microcopy: voz activa, perspectiva del usuario, mensajes de error y estados vacíos.

### docs (arquitectura / ops / adr) (4 archivos, 48.645 bytes)

#### `docs/deploy-vercel.md` — 16.846 B (a: 3.170, b: 2.086, c: 11.590)

- **(c) [517 B, L1–L6]:** Alcance de la guía para Ivan (clics manuales, sin MCP/CLI/API de Vercel) y estado previo de #18/#19.
- **(a) [702 B, L7–L12]:** Descripción del deploy ISR de `web/` (`/` y `/ciudad/[slug]`, `revalidate = 1800`, 13 ciudades, `git.deploymentEnabled: false`). Duplica `web/next.config.ts`, `web/src/app/ciudad/[slug]/page.tsx`, `web/src/lib/constants.ts` y `web/vercel.json`.
- **(c) [5.977 B, L13–L46]:** Requisitos de Vercel Hobby ($0, sin tarjeta), decisión 1a+2a de Ivan y pasos manuales de importación, primer deploy y Deployment Protection.
- **(a) [741 B, L47–L54]:** Salida en `web/.next` y cobertura de `web/src/lib/static-export.test.ts` y rutas de `web/src/app/`. Duplica esos archivos.
- **(b) [2.086 B, L55–L85]:** Verificación `curl` post-deploy de 404 y headers exactos (CSP, `Referrer-Policy`, `X-Content-Type-Options`, HSTS). Check: `web/src/lib/security-headers.test.ts` (en repo) + smoke test HTTP post-deploy en CI/manual.
- **(c) [2.385 B, L86–L103]:** Checklist visual manual en navegador y troubleshooting de «INA no responde».
- **(a) [743 B, L104–L115]:** Controles técnicos del riesgo aceptado de `'unsafe-inline'`. Duplica `web/src/lib/text-only.test.ts`, `web/vercel.json` (y solapa con `docs/architecture.md`).
- **(c) [1.549 B, L116–L134]:** Procedimiento manual de rollback en Vercel y lista de env vars de Telegram en `riometrics-server` (Production).
- **(a) [585 B, L135–L138]:** Funcionamiento del workflow `redeploy-diario.yml`. Duplica `.github/workflows/redeploy-diario.yml`.
- **(c) [1.162 B, L139–L148]:** Reglas manuales «Qué no hacer» y nota histórica de Neon PR #23.
- **(a) [399 B, L149–L160]:** Comandos locales `test`, `build`, `test:export` y orden en CI. Duplica `web/package.json`, `web/vitest.config.ts` y `.github/workflows/ci.yml`.

#### `docs/architecture.md` — 12.155 B (a: 11.530, b: 0, c: 625)

- **(a) [497 B, L1–L4]:** Rutas `/` y `/ciudad/[slug]` (`revalidate = 1800`, `dynamicParams = false`), sin `output: "export"`. Duplica `web/next.config.ts`, `web/src/app/page.tsx`, `web/src/app/ciudad/[slug]/page.tsx` y `web/src/lib/constants.ts`.
- **(a) [1.830 B, L5–L24]:** Lectura del INA: URL 90 días, `INA_MAX_BYTES` (2 MiB), `readCappedBytes`, errores, timeout 15 s, 1 reintento, `RiverUpstream`. Duplica `web/src/lib/constants.ts`, `web/src/lib/ina-urls.ts`, `web/src/lib/ina-fetch.ts`, `web/src/lib/read-capped-body.ts`, `web/src/lib/cities.ts`.
- **(a) [1.057 B, L25–L34]:** Lectura de NOAA en build (`loadEnsoCard`, fallbacks, fixtures). Duplica `web/src/app/page.tsx`, `web/src/lib/load-enso-card.ts`, `web/src/lib/constants.ts`, `web/src/lib/load-enso-card.test.ts`.
- **(a) [855 B, L35–L45]:** Hoy contra otros años (`RiverComparison`, años 1983–2023, `annual-peaks.json`, `annual-peaks.mjs`). Duplica `web/src/components/river-comparison.tsx`, `web/src/lib/year-comparison.ts`, `web/src/lib/annual-peaks.json`.
- **(a) [553 B, L46–L51]:** Lluvia prevista (Open-Meteo, coordenadas Paso de la Patria, fallback, CC BY 4.0). Duplica `web/src/lib/rain-forecast.ts` y `web/src/lib/constants.ts`.
- **(a) [1.939 B, L52–L57]:** Prefectura: `/api/prefectura/stations`, regla de 3 h, >34 h, `variation_m`/`period_h`, historial 7/30 días. Duplica `web/src/lib/constants.ts`, `web/src/lib/primary-reading.ts`, `web/src/lib/prefectura.ts`, `web/src/lib/prefectura-history.ts`, `server/src/prefectura-endpoint.ts`.
- **(a) [660 B, L58–L62]:** Mapa de estaciones del INA: `GET /api/ina/stations`, 10 estaciones, `s-maxage=3600`, MapLibre GL Positron diferido. Duplica `server/src/ina-stations-constants.ts`, `server/src/ina-stations-endpoint.ts`, `web/src/components/river-stations-map.tsx`, `web/src/components/stations-map-canvas.ts`.
- **(a) [1.527 B, L63–L72]:** Avisos por Telegram: cron `0 17 * * *`, `CRON_SECRET`, serie 18, at-most-once, `ifMatch`/`allowOverwrite: false`, `blob-state-store.ts`. Duplica `server/vercel.json`, `server/api/cron/telegram.ts`, `server/src/telegram/run-telegram-alerts.ts`, `server/src/telegram/blob-state-store.ts`.
- **(c) [405 B, L73–L81]:** Nombres de secretos cargados por Ivan en Production y descripción pública del canal de Telegram.
- **(a) [478 B, L82–L91]:** Headers de seguridad en `web/vercel.json`. Duplica `web/vercel.json` y `web/src/lib/security-headers.test.ts`.
- **(a) [1.173 B, L92–L103]:** Controles técnicos del riesgo aceptado (`noDangerouslySetInnerHtml`, `text-only.test.ts`, `?ciudad=`, `localStorage`, `connect-src`). Duplica `web/src/lib/text-only.test.ts`, `web/src/lib/city-selection.ts`, `web/src/lib/city-storage.ts`, `web/vercel.json`.
- **(c) [146 B, L104–L105]:** Backlog de CSP con hashes y decisión de no abrir CSP para Vercel Toolbar.
- **(a) [961 B, L106–L111]:** Historial de Prefectura, Neon e ingest (`prefectura_readings`, schedule `0 */2 * * *`, `history.ts`). Duplica `server/db/migrations/0001_prefectura_readings.sql`, `server/vercel.json`, `server/api/prefectura/ingest.ts`, `server/api/prefectura/history.ts`, `server/src/constants.ts`.
- **(c) [74 B, L112–L114]:** Nota de gestión externa del dominio propio.

#### `docs/adr/0001-prefectura-history.md` — 11.213 B (a: 5.216, b: 0, c: 5.997)

- **(c) [3.783 B, L1–L34]:** Contexto, opciones evaluadas (Neon Free vs Blob; Vercel Schedules vs Plan B crons vs GHA) y decisión de retención 12 meses / $0.
- **(a) [1.695 B, L35–L65]:** Esquema SQL `prefectura_readings`, índice y notas de columnas. Duplica `server/db/migrations/0001_prefectura_readings.sql` y `server/src/constants.ts` (`PREFECTURA_STATION_ALLOWLIST`).
- **(a) [503 B, L66–L74]:** Roles Postgres `prefectura_ingest` y `prefectura_reader`. Duplica `server/db/roles/0001_prefectura_grants.sql`.
- **(c) [655 B, L75–L81]:** Carga manual de `PREFECTURA_DB_WRITE_URL` / `PREFECTURA_DB_READ_URL` en Vercel Production.
- **(a) [1.641 B, L82–L93]:** Contrato de ingesta, fetch seguro, validación fail-closed y deduplicación `ON CONFLICT DO NOTHING`. Duplica `server/vercel.json`, `server/src/constants.ts`, `server/api/prefectura/ingest.ts`, `server/src/prefectura-history/`.
- **(a) [1.377 B, L94–L110]:** Contrato de `GET /api/prefectura/history` y gráfico aparte en `web/`. Duplica `server/api/prefectura/history.ts`, `web/src/lib/constants.ts`, `web/src/lib/prefectura-history.ts`.
- **(c) [1.559 B, L111–L122]:** Análisis de riesgos de seguridad, tope de costo $0 y consecuencias aceptadas.

#### `docs/OPERATIONS.md` — 8.431 B (a: 1.862, b: 0, c: 6.569)

- **(c) [3.983 B, L1–L52]:** Inventario de enlaces, cuentas, estado de deploys manuales, rollback y tabla de secretos/rotación.
- **(a) [637 B, L53–L60]:** Cron `/api/cron/telegram` y Schedule `prefectura-ingest`. Duplica `server/vercel.json`.
- **(a) [1.225 B, L61–L71]:** Workflows `redeploy-diario.yml`, `ina-sin-dato.yml`, `ci.yml`, `dependabot.yml` y `overrides` de `zod`. Duplica `.github/workflows/*`, `.github/dependabot.yml` y `server/package.json`.
- **(c) [2.586 B, L72–L109]:** Fuentes externas sin key, reglas «Qué NO hacer», workflows del Project #3, runbook de alta de Neon y pendientes.

### specs (84 archivos, 94.729 bytes)

#### `specs/011-prefectura/spec.md` — 6.509 B (a: 3.412, b: 2.497, c: 600)

- **(c) [383 B, L1–L8]:** Estado y motivación de Prefectura.
- **(a) [1.148 B, L9–L16]:** Comportamiento en main (`/api/prefectura/stations`, regla 3 h, `variation_m`/`period_h`). Duplica `web/src/lib/primary-reading.ts`, `web/src/lib/prefectura.ts`, `server/src/prefectura-endpoint.ts`.
- **(b) [500 B, L17–L26]:** Criterios de #118 (meses EN/ES en mayúsculas, offset `-03:00`, `PrefecturaParseError`). Check: `server/src/parse-prefectura.test.ts`.
- **(b) [1.670 B, L27–L45]:** Criterios de #110 y #111 (regla 3 h, línea fuente, tendencia de Prefectura). Check: `web/src/lib/primary-reading.test.ts` y `web/src/lib/prefectura.test.ts`.
- **(a) [2.264 B, L46–L63]:** Diseño e implementación de #112 (Neon Free, tabla `prefectura_readings`, schedule 2 h, `history.ts`, gráfico aparte). Duplica `server/db/migrations/0001_prefectura_readings.sql`, `server/api/prefectura/ingest.ts`, `server/api/prefectura/history.ts`, `web/src/lib/prefectura-history.ts`.
- **(b) [327 B, L64–L71]:** Criterios borrador de #112 (deduplicación, descarte de `S/E`, degradación). Check: tests en `server/src/prefectura-history/` y `web/src/lib/prefectura-history.test.ts`.
- **(c) [217 B, L72–L74]:** Preguntas abiertas.

#### `specs/INDEX.md` — 6.310 B (a: 0, b: 0, c: 6.310)

- **(c) [6.310 B, L1–L56]:** Índice de 20 carpetas de specs, issues cubiertos y resumen de 20 preguntas abiertas.

#### `specs/018-paginas-ciudad-llm/spec.md` — 6.042 B (a: 0, b: 3.427, c: 2.615)

- **(c) [2.120 B, L1–L35]:** Por qué, decisión de arranque, alcance aprobado de producto y exclusiones (MCP/ChatGPT).
- **(b) [1.333 B, L36–L48]:** Condiciones vinculantes de Architect (ISR `revalidate = 1800`, `dynamicParams = false`, redirect en `vercel.json`, timeout 8 s, 2 MiB, CSP sin cambios, JSON-LD en `city-jsonld.tsx`). Check: `web/src/lib/static-export.test.ts`, `web/src/lib/city-jsonld.test.ts`, `web/src/lib/security-headers.test.ts`.
- **(b) [2.094 B, L49–L65]:** Criterios de aceptación de `/ciudad/{slug}`, `robots.txt`, `sitemap.xml` y 308 en Preview. Check: Vitest en `web/` (`city-metadata.test.ts`, `load-river-page.test.tsx`) + smoke test HTTP.
- **(c) [495 B, L66–L71]:** Preguntas abiertas (`llms.txt`, cierre de copy «Dato viejo»).

#### `specs/012-avisos-telegram/spec.md` — 4.039 B (a: 1.265, b: 0, c: 2.774)

- **(c) [340 B, L1–L8]:** Estado y motivación de avisos por Telegram.
- **(a) [1.265 B, L9–L20]:** Implementación en main (cron `0 17 * * *`, `CRON_SECRET`, `ifMatch`/`allowOverwrite: false`, Blob privado). Duplica `server/vercel.json`, `server/api/cron/telegram.ts`, `server/src/telegram/blob-state-store.ts`, `server/src/telegram/run-telegram-alerts.ts`.
- **(c) [2.434 B, L21–L45]:** Alcance pendiente de #33, borrador #88, criterios sin OK en #32 y preguntas abiertas.

#### `specs/001-lectura-ina/spec.md` — 3.861 B (a: 0, b: 2.251, c: 1.610)

- **(c) [1.023 B, L1–L22]:** Por qué, alcance general y fuera de alcance de #12.
- **(b) [2.251 B, L23–L51]:** Criterios de aceptación de #12, #15, #46 y #95 (export estático, fetch seguro, parser -2..15 m, estados, sin HTML, CSP, tendencia, copy). Check: Vitest + Biome en `web/` (`parse-series.test.ts`, `trend.test.ts`, `text-only.test.ts`, `security-headers.test.ts`).
- **(c) [587 B, L52–L55]:** Preguntas abiertas (umbral 34 h vs 40 h y fecha de OK de #46).

#### `specs/019-mapa-estaciones-ina/spec.md` — 3.634 B (a: 1.294, b: 519, c: 1.821)

- **(c) [1.414 B, L1–L24]:** Por qué, licencia CC BY 4.0, atribución y alcance aprobado de las 10 estaciones.
- **(b) [519 B, L25–L32]:** Criterios de aceptación (colores por umbral, popup, fallback en lista sin `0`, pie y legibilidad 360 px). Check: `web/src/components/river-stations-map.test.tsx`.
- **(a) [1.294 B, L33–L39]:** Arquitectura implementada (OpenFreeMap + MapLibre Positron diferido, CSP, `GET /api/ina/stations`, 10 estaciones). Duplica `web/vercel.json`, `web/src/components/river-stations-map.tsx`, `web/src/components/stations-map-canvas.ts`, `server/src/ina-stations-endpoint.ts`, `server/src/ina-stations-constants.ts`.
- **(c) [407 B, L40–L46]:** Fuera de alcance y preguntas abiertas.

#### `specs/008-comparacion-y-dia/spec.md` — 3.550 B (a: 769, b: 1.891, c: 890)

- **(c) [294 B, L1–L8]:** Estado y motivación de comparación con otros años y día elegido.
- **(a) [769 B, L9–L14]:** Alcance en main (años 1983/1992/1998/2014/2023, `annual-peaks.json`, títulos). Duplica `web/src/lib/year-comparison.ts`, `web/src/lib/annual-peaks.json`, `web/src/lib/year-comparison-copy.ts`.
- **(b) [1.891 B, L15–L38]:** Criterios de #28, #91 y #84 (picos exactos, sin palabra récord, 1956/1987 incompletos, nav móvil en día pasado). Check: `web/src/lib/year-comparison.test.ts`, `web/src/components/river-comparison.test.tsx`, tests de `mobile-nav.tsx`.
- **(c) [596 B, L39–L46]:** Fuera de alcance y preguntas abiertas.

#### `specs/011-prefectura/decisiones.md` — 2.891 B (a: 0, b: 0, c: 2.891)

- **(c) [2.891 B, L1–L31]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/006-aguas-arriba/spec.md` — 2.883 B (a: 561, b: 0, c: 2.322)

- **(c) [345 B, L1–L8]:** Estado y motivación de aguas arriba.
- **(a) [561 B, L9–L12]:** Tarjeta «Río arriba» en main (Itatí niveles 6,80/7,50 m, `Dato viejo (DD/MM)`). Duplica `web/src/lib/cities.ts` y `web/src/lib/upstream-gauge-view.ts`.
- **(c) [1.977 B, L13–L34]:** Alcance y criterios no vigentes de la tira de 7 puertos (#26) y preguntas abiertas.

#### `specs/004-grafico-historial/spec.md` — 2.530 B (a: 0, b: 1.083, c: 1.447)

- **(c) [1.137 B, L1–L20]:** Por qué, alcance y fuera de alcance del gráfico de historial.
- **(b) [1.083 B, L21–L36]:** Criterios de #24, #36 y #109 (30 días default, cortes sin interpolar, bordes 6,50/7,00 m, eje Y 3–5 enteros en 320 px, botón 7 días). Check: `web/src/lib/series-chart-geometry.test.ts` y tests de componente.
- **(c) [310 B, L37–L40]:** Preguntas abiertas (P-1.1 y PR #109).

#### `specs/018-paginas-ciudad-llm/decisiones.md` — 2.204 B (a: 0, b: 0, c: 2.204)

- **(c) [2.204 B, L1–L26]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/005-pronostico-ina/spec.md` — 2.187 B (a: 0, b: 657, c: 1.530)

- **(c) [1.124 B, L1–L18]:** Por qué, alcance original de #25 y lo que describe el README de main.
- **(b) [657 B, L19–L27]:** Criterios de aceptación de #25 (`forecast_date` más nuevo, banda inferior/media/superior, aviso >8 días). Check: tests unitarios de pronóstico en `web/src/lib/`.
- **(c) [406 B, L28–L31]:** Preguntas abiertas (P-2.1 y alcance de ciudades).

#### `specs/002-deploy-y-docs/spec.md` — 2.014 B (a: 0, b: 215, c: 1.799)

- **(c) [1.035 B, L1–L21]:** Por qué, alcance y fuera de alcance del deploy en Vercel Hobby.
- **(b) [215 B, L22–L29]:** Criterios de #17 (archivos tocados y CSP byte a byte igual). Check: `web/src/lib/security-headers.test.ts` y CI.
- **(c) [764 B, L30–L42]:** Criterios documentales de #13/#21/#20 y preguntas abiertas.

#### `specs/README.md` — 1.981 B (a: 0, b: 0, c: 1.981)

- **(c) [1.981 B, L1–L42]:** Guía del flujo `specs/` (corte entre issues y specs, rutina de entrada, comandos de estado y preguntas abiertas).

#### `specs/000-flujo-spec-driven/spec.md` — 1.973 B (a: 0, b: 0, c: 1.973)

- **(c) [1.973 B, L1–L40]:** Especificación documental del flujo spec-driven para cualquier harness.

#### `specs/013-ciudades-litoral/spec.md` — 1.918 B (a: 978, b: 362, c: 578)

- **(c) [234 B, L1–L8]:** Estado y motivación de ciudades del Litoral.
- **(a) [978 B, L9–L20]:** Catálogo `CITIES` (13 slugs), `?ciudad=`, `localStorage` `riometrics.ciudad`, títulos. Duplica `web/src/lib/cities.ts`, `web/src/lib/city-selection.ts`, `web/src/lib/city-storage.ts`.
- **(b) [362 B, L21–L27]:** Criterios de #41 (lista cerrada, sin niveles no inventa estado, foco visible, `prefers-reduced-motion`). Check: `web/src/lib/cities.test.ts`, `web/src/lib/city-selection.test.ts` y tests CSS/a11y en `web/`.
- **(c) [344 B, L28–L34]:** Fuera de alcance y preguntas abiertas.

#### `specs/010-lluvia-prevista/spec.md` — 1.913 B (a: 617, b: 370, c: 926)

- **(c) [182 B, L1–L8]:** Estado y motivación de lluvia prevista.
- **(a) [617 B, L9–L18]:** Alcance vigente (Paso de la Patria, Open-Meteo, `Sin pronóstico de lluvia`, CSP). Duplica `web/src/lib/rain-forecast.ts`, `web/src/lib/constants.ts`, `web/vercel.json`.
- **(c) [263 B, L19–L22]:** Diferencias históricas respecto al issue #30.
- **(b) [370 B, L23–L31]:** Criterios vigentes (7 días DD/MM, 0 mm visible, error sin romper página, CC BY 4.0). Check: `web/src/lib/rain-forecast.test.ts` y test de componente.
- **(c) [481 B, L32–L39]:** Fuera de alcance y preguntas abiertas.

#### `specs/009-eventos-observados/spec.md` — 1.595 B (a: 0, b: 0, c: 1.595)

- **(c) [1.595 B, L1–L26]:** Iniciativa cerrada sin construir (#29): criterios históricos no vigentes.

#### `specs/014-enso-noaa/spec.md` — 1.459 B (a: 845, b: 0, c: 614)

- **(c) [252 B, L1–L8]:** Estado y motivación de El Niño / La Niña.
- **(a) [845 B, L9–L18]:** Alcance vigente (`loadEnsoCard` en build, fallbacks, sin NOAA en `connect-src`). Duplica `web/src/lib/load-enso-card.ts`, `web/src/lib/enso-copy.ts`, `web/vercel.json`.
- **(c) [362 B, L19–L25]:** Fuera de alcance y preguntas abiertas.

#### `specs/015-satelite/spec.md` — 1.384 B (a: 254, b: 0, c: 1.130)

- **(c) [587 B, L1–L14]:** Estado, motivación y resumen de PRs #51, #54, #57.
- **(a) [254 B, L15–L16]:** Fallback `onError` y `SATELLITE_ALL_ERROR_TEXT`. Duplica `web/src/lib/satellite.ts` y `web/src/components/satellite-card.test.tsx`.
- **(c) [543 B, L17–L27]:** Contexto de #87, criterios y preguntas abiertas.

#### `specs/007-compartir-whatsapp/spec.md` — 1.366 B (a: 0, b: 0, c: 1.366)

- **(c) [1.366 B, L1–L30]:** Iniciativa cerrada sin construir (#27): alcance/criterios históricos no vigentes.

#### `specs/019-mapa-estaciones-ina/decisiones.md` — 1.326 B (a: 0, b: 0, c: 1.326)

- **(c) [1.326 B, L1–L17]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/012-avisos-telegram/decisiones.md` — 1.308 B (a: 0, b: 0, c: 1.308)

- **(c) [1.308 B, L1–L27]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/003-limpieza-sin-base/spec.md` — 1.290 B (a: 0, b: 514, c: 776)

- **(c) [647 B, L1–L16]:** Por qué, alcance y fuera de alcance de la limpieza de Neon/ingest.
- **(b) [514 B, L17–L23]:** Criterios de aceptación (diff sin `web/`, CI solo con `web`, grep sin `src/`/`db/`/`@neondatabase`). Check: `.github/workflows/ci.yml` y check de repo en CI.
- **(c) [129 B, L24–L26]:** Preguntas abiertas.

#### `specs/001-lectura-ina/decisiones.md` — 1.262 B (a: 0, b: 0, c: 1.262)

- **(c) [1.262 B, L1–L28]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/017-deuda-chica/spec.md` — 1.255 B (a: 0, b: 0, c: 1.255)

- **(c) [1.255 B, L1–L26]:** Lista histórica de deuda chica post-MVP (#77) y cierre sin recontrastar.

#### `specs/008-comparacion-y-dia/decisiones.md` — 1.190 B (a: 0, b: 0, c: 1.190)

- **(c) [1.190 B, L1–L21]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/016-seguridad-dependencias/spec.md` — 1.169 B (a: 484, b: 170, c: 515)

- **(c) [180 B, L1–L8]:** Estado y motivación de seguridad de dependencias.
- **(a) [484 B, L9–L16]:** Configuración de Dependabot, `npm ci`, `npm audit --audit-level=high` y `gitleaks`. Duplica `.github/dependabot.yml`, `.github/workflows/ci.yml` y `web/src/lib/supply-chain-config.test.ts`.
- **(b) [170 B, L17–L20]:** Criterios de aceptación (CI verde y gestión de hallazgos de audit). Check: `.github/workflows/ci.yml`.
- **(c) [335 B, L21–L27]:** Fuera de alcance y preguntas abiertas.

#### `specs/002-deploy-y-docs/decisiones.md` — 966 B (a: 0, b: 0, c: 966)

- **(c) [966 B, L1–L17]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/006-aguas-arriba/decisiones.md` — 745 B (a: 0, b: 0, c: 745)

- **(c) [745 B, L1–L17]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/005-pronostico-ina/decisiones.md` — 734 B (a: 0, b: 0, c: 734)

- **(c) [734 B, L1–L11]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/010-lluvia-prevista/decisiones.md` — 668 B (a: 0, b: 0, c: 668)

- **(c) [668 B, L1–L13]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/011-prefectura/tasks/112-historial-de-prefectura.md` — 597 B (a: 0, b: 0, c: 597)

- **(c) [597 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/019-mapa-estaciones-ina/tasks/113-mapa-de-estaciones-del-ina.md` — 579 B (a: 0, b: 0, c: 579)

- **(c) [579 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/004-grafico-historial/decisiones.md` — 572 B (a: 0, b: 0, c: 572)

- **(c) [572 B, L1–L13]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/000-flujo-spec-driven/decisiones.md` — 532 B (a: 0, b: 0, c: 532)

- **(c) [532 B, L1–L10]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/016-seguridad-dependencias/decisiones.md` — 522 B (a: 0, b: 0, c: 522)

- **(c) [522 B, L1–L9]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/012-avisos-telegram/tasks/033-aviso-privado-si-ina-y-prefectura-no-coinciden.md` — 505 B (a: 0, b: 0, c: 505)

- **(c) [505 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/000-flujo-spec-driven/tasks/000-01-adoptar-flujo.md` — 504 B (a: 0, b: 0, c: 504)

- **(c) [504 B, L1–L19]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/011-prefectura/tasks/118-prefectura-month-en.md` — 487 B (a: 0, b: 0, c: 487)

- **(c) [487 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/018-paginas-ciudad-llm/tasks/106-paginas-ciudad-slug-indexables.md` — 466 B (a: 0, b: 0, c: 466)

- **(c) [466 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/008-comparacion-y-dia/tasks/084-la-nav-movil-nombra-el-dia-pasado.md` — 463 B (a: 0, b: 0, c: 463)

- **(c) [463 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/006-aguas-arriba/tasks/026-tira-de-siete-puertos-aguas-arriba.md` — 460 B (a: 0, b: 0, c: 460)

- **(c) [460 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/011-prefectura/tasks/111-tendencia-de-prefectura.md` — 460 B (a: 0, b: 0, c: 460)

- **(c) [460 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/015-satelite/decisiones.md` — 456 B (a: 0, b: 0, c: 456)

- **(c) [456 B, L1–L11]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/011-prefectura/tasks/110-prefectura-como-dato-principal-si-es-mas-nueva.md` — 449 B (a: 0, b: 0, c: 449)

- **(c) [449 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/014-enso-noaa/decisiones.md` — 429 B (a: 0, b: 0, c: 429)

- **(c) [429 B, L1–L7]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/003-limpieza-sin-base/decisiones.md` — 420 B (a: 0, b: 0, c: 420)

- **(c) [420 B, L1–L7]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/001-lectura-ina/tasks/015-tendencia-contra-la-ultima-lectura-anterior.md` — 406 B (a: 0, b: 0, c: 406)

- **(c) [406 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/004-grafico-historial/tasks/109-periodo-de-7-dias-en-el-grafico.md` — 399 B (a: 0, b: 0, c: 399)

- **(c) [399 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/003-limpieza-sin-base/tasks/022-borrar-ingest-y-base-neon-dormido.md` — 389 B (a: 0, b: 0, c: 389)

- **(c) [389 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/009-eventos-observados/decisiones.md` — 389 B (a: 0, b: 0, c: 389)

- **(c) [389 B, L1–L9]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/012-avisos-telegram/tasks/032-avisos-al-cruzar-alerta-o-evacuacion.md` — 382 B (a: 0, b: 0, c: 382)

- **(c) [382 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/012-avisos-telegram/tasks/088-alertas-de-telegram-por-ciudad.md` — 380 B (a: 0, b: 0, c: 380)

- **(c) [380 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/006-aguas-arriba/tasks/044-tarjeta-de-una-escala-rio-arriba.md` — 377 B (a: 0, b: 0, c: 377)

- **(c) [377 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/017-deuda-chica/tasks/077-deuda-chica-post-mvp.md` — 375 B (a: 0, b: 0, c: 375)

- **(c) [375 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/001-lectura-ina/tasks/012-pagina-estatica-que-lee-el-ina.md` — 374 B (a: 0, b: 0, c: 374)

- **(c) [374 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/011-prefectura/tasks/031-prefectura-como-segunda-fuente.md` — 369 B (a: 0, b: 0, c: 369)

- **(c) [369 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/015-satelite/tasks/087-fallback-onerror-de-la-imagen-satelital.md` — 369 B (a: 0, b: 0, c: 369)

- **(c) [369 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/002-deploy-y-docs/tasks/017-apagar-deploys-desde-git-y-fijar-node-22.md` — 368 B (a: 0, b: 0, c: 368)

- **(c) [368 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/011-prefectura/tasks/078-prefectura-en-todas-las-ciudades-con-estacion.md` — 368 B (a: 0, b: 0, c: 368)

- **(c) [368 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/004-grafico-historial/tasks/024-grafico-del-historial.md` — 364 B (a: 0, b: 0, c: 364)

- **(c) [364 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/001-lectura-ina/tasks/046-logo-siglas-y-hora-por-la-manana.md` — 361 B (a: 0, b: 0, c: 361)

- **(c) [361 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/013-ciudades-litoral/tasks/041-selector-de-ciudades-del-litoral.md` — 359 B (a: 0, b: 0, c: 359)

- **(c) [359 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/010-lluvia-prevista/tasks/030-lluvia-prevista-de-7-dias.md` — 358 B (a: 0, b: 0, c: 358)

- **(c) [358 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/002-deploy-y-docs/tasks/021-readme-claude-md-y-arquitectura-sin-base.md` — 354 B (a: 0, b: 0, c: 354)

- **(c) [354 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/002-deploy-y-docs/tasks/013-docs-de-deploy-en-vercel-hobby.md` — 353 B (a: 0, b: 0, c: 353)

- **(c) [353 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/002-deploy-y-docs/tasks/020-primer-deploy-manual.md` — 352 B (a: 0, b: 0, c: 352)

- **(c) [352 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/012-avisos-telegram/tasks/101-guardar-la-marca-antes-de-enviar.md` — 351 B (a: 0, b: 0, c: 351)

- **(c) [351 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/008-comparacion-y-dia/tasks/076-titular-con-la-altura-del-dia.md` — 349 B (a: 0, b: 0, c: 349)

- **(c) [349 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/005-pronostico-ina/tasks/025-pronostico-del-ina.md` — 348 B (a: 0, b: 0, c: 348)

- **(c) [348 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/001-lectura-ina/tasks/095-la-tarjeta-dice-fuentes-no-umbrales.md` — 346 B (a: 0, b: 0, c: 346)

- **(c) [346 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/012-avisos-telegram/tasks/103-dos-corridas-no-duplican-el-aviso.md` — 342 B (a: 0, b: 0, c: 342)

- **(c) [342 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/014-enso-noaa/tasks/050-tarjeta-el-nino-la-nina.md` — 342 B (a: 0, b: 0, c: 342)

- **(c) [342 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/016-seguridad-dependencias/tasks/090-dependabot-audit-y-gitleaks.md` — 336 B (a: 0, b: 0, c: 336)

- **(c) [336 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/015-satelite/tasks/051-tarjeta-satelital.md` — 335 B (a: 0, b: 0, c: 335)

- **(c) [335 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/013-ciudades-litoral/decisiones.md` — 331 B (a: 0, b: 0, c: 331)

- **(c) [331 B, L1–L7]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/009-eventos-observados/tasks/029-eventos-de-prensa.md` — 323 B (a: 0, b: 0, c: 323)

- **(c) [323 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/008-comparacion-y-dia/tasks/028-hoy-contra-otros-anos-y-picos.md` — 322 B (a: 0, b: 0, c: 322)

- **(c) [322 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/008-comparacion-y-dia/tasks/091-dejar-claro-un-dia-pasado.md` — 322 B (a: 0, b: 0, c: 322)

- **(c) [322 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/007-compartir-whatsapp/tasks/027-whatsapp-y-pwa.md` — 316 B (a: 0, b: 0, c: 316)

- **(c) [316 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/004-grafico-historial/tasks/036-eje-y-margen-y-flechas-del-grafico.md` — 312 B (a: 0, b: 0, c: 312)

- **(c) [312 B, L1–L15]:** Metadatos YAML y estado de tarea en el flujo spec-driven.

#### `specs/007-compartir-whatsapp/decisiones.md` — 300 B (a: 0, b: 0, c: 300)

- **(c) [300 B, L1–L7]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

#### `specs/017-deuda-chica/decisiones.md` — 251 B (a: 0, b: 0, c: 251)

- **(c) [251 B, L1–L5]:** Registro histórico de decisiones aprobadas y preguntas sin cerrar.

### .agents/skills (modern-web-guidance) (210 archivos, 1.981.989 bytes)

Paquete de terceros genérico de plataforma web (`0` bytes específicos de riometrics en clase `a`). Se listan los 210 archivos ordenados de mayor a menor peso con su descomposición por secciones `##`.

#### `.agents/skills/modern-web-guidance/guides/accessibility/accessibility.md` — 51.700 B (a: 0, b: 10.024, c: 41.676)

- **(c) [3.007 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [8.618 B] `## 1. Content Navigability and Structure`:** Criterio de accesibilidad y experiencia de usuario
- **(b) [3.499 B] `## 2. Semantic HTML and ARIA`:** Reglas DOM/ARIA/foco/escala verificables con `axe-core` / Biome a11y / tests Vitest+RTL en `web/`
- **(c) [11.722 B] `## 3. Accessible Names and Descriptions`:** Criterio de accesibilidad y experiencia de usuario
- **(c) [3.253 B] `## 4. Document Metadata and Language`:** Criterio de accesibilidad y experiencia de usuario
- **(b) [6.399 B] `## 5. Keyboard and Focus Management`:** Reglas DOM/ARIA/foco/escala verificables con `axe-core` / Biome a11y / tests Vitest+RTL en `web/`
- **(c) [6.600 B] `## 6. Alternate Text and Media`:** Criterio de accesibilidad y experiencia de usuario
- **(c) [1.890 B] `## 7. Forms and Input Controls`:** Criterio de accesibilidad y experiencia de usuario
- **(c) [2.631 B] `## 8. Live Regions`:** Criterio de accesibilidad y experiencia de usuario
- **(c) [186 B] `## 9. Color`:** Criterio de accesibilidad y experiencia de usuario
- **(b) [126 B] `## 10. Typography`:** Reglas DOM/ARIA/foco/escala verificables con `axe-core` / Biome a11y / tests Vitest+RTL en `web/`
- **(c) [106 B] `## 11. Motion and Preferences`:** Criterio de accesibilidad y experiencia de usuario
- **(c) [2.825 B] `## 12. Modals and Native Dialogs`:** Criterio de accesibilidad y experiencia de usuario
- **(c) [838 B] `## 13. Testing Validations`:** Criterio de accesibilidad y experiencia de usuario

#### `.agents/skills/modern-web-guidance/guides/ui-components/stack-drill-down.md` — 37.348 B (a: 0, b: 0, c: 37.348)

- **(c) [20 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.907 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [35.421 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/swipe-to-remove.md` — 34.703 B (a: 0, b: 0, c: 34.703)

- **(c) [780 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [25.304 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.725 B] `## Best practices and pitfalls`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.628 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.266 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/menu.md` — 31.801 B (a: 0, b: 0, c: 31.801)

- **(c) [710 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.595 B] `## Commands, links, and what makes a menu`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [6.587 B] `## Open and position the menu`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.798 B] `## Keyboard and focus`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [10.133 B] `## Implementing the interaction`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.000 B] `## Verify before finishing`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.514 B] `## Align menu item content`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.464 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/security.md` — 30.035 B (a: 0, b: 0, c: 30.035)

- **(c) [313 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.131 B] `## Table of Contents`:** Arquitectura o flujo de seguridad de producto
- **(c) [1.593 B] `## When to apply this skill`:** Arquitectura o flujo de seguridad de producto
- **(c) [6.095 B] `## Phase 1: Quick Wins & Obvious Anti-Patterns`:** Arquitectura o flujo de seguridad de producto
- **(c) [5.172 B] `## Phase 2: Discovery & Data Collection (Prerequisites)`:** Arquitectura o flujo de seguridad de producto
- **(c) [15.731 B] `## Phase 3: Interpreting Results & Enforcement`:** Arquitectura o flujo de seguridad de producto

#### `.agents/skills/modern-web-guidance/guides/webmcp/agentic-javascript-tools.md` — 22.675 B (a: 0, b: 0, c: 22.675)

- **(c) [1.145 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.239 B] `## Registration and Lifecycle`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [727 B] `## Defining Parameters`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.508 B] `## Writing Tool and Parameter Descriptions`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.318 B] `## Execution Patterns`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.488 B] `## Flagging Consequential Tools`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [870 B] `## Flagging Debugging Tools`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.303 B] `## In-Page Agents and Testing (`getTools` and `executeTool`)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [447 B] `## Tool Factory Pattern`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [647 B] `## TypeScript Types`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.703 B] `## Framework support`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.972 B] `## API Notes`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [308 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/tabs.md` — 22.204 B (a: 0, b: 0, c: 22.204)

- **(c) [21 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.456 B] `## Basic markup`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.341 B] `## Keyboard interaction`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.755 B] `## Styling`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [11.068 B] `## Handling tabs that don’t fit`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.563 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/toolbar.md` — 22.057 B (a: 0, b: 0, c: 22.057)

- **(c) [558 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.091 B] `## Structure and semantics`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [751 B] `## Action buttons and feedback`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [454 B] `## Keyboard navigation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [643 B] `## Vertical toolbar`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.250 B] `## Visible states`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.524 B] `## Tooltips for icon-only buttons`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.056 B] `## Overflow menu for secondary actions (optional)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [6.730 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/css-layout.md` — 21.659 B (a: 0, b: 0, c: 21.659)

- **(c) [883 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.342 B] `## 1 Fundamentals`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.456 B] `## 2 Flexbox`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.644 B] `## 3 Grid and subgrid`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.217 B] `## 4 Container queries`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.167 B] `## 5 Native overlays, anchor positioning, and stacking contexts`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.081 B] `## 6 Overflow tracking and layout stability`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [749 B] `## 7 Viewport mechanics and track distribution`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.120 B] `## 8 Grid lanes (aka masonry)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-components/hovercard.md` — 21.358 B (a: 0, b: 0, c: 21.358)

- **(c) [533 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [6.364 B] `## 1. Triggering the hovercard`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [498 B] `## 2. Positioning with Anchor Positioning`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.905 B] `## 3. Animating entry and exit`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.614 B] `## 4. OPTIONAL: Seamlessly morphing to the next page`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [9.444 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/html/html.md` — 21.320 B (a: 0, b: 5.655, c: 15.665)

- **(c) [8 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [347 B] `## Table of Contents`:** Diseño de interacción o estética de controles
- **(b) [3.770 B] `## 1. Fundamental Semantics and Validation`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [2.954 B] `## 2. Content Grouping and Attribution`:** Diseño de interacción o estética de controles
- **(c) [2.335 B] `## 3. Resource Prioritization and Performance`:** Diseño de interacción o estética de controles
- **(c) [3.009 B] `## 4. Native Overlays: Dialogs and Popovers`:** Diseño de interacción o estética de controles
- **(c) [2.311 B] `## 5. Disclosures: Details and Summary`:** Diseño de interacción o estética de controles
- **(c) [1.733 B] `## 6. Focus Boundaries and Visibility`:** Diseño de interacción o estética de controles
- **(b) [1.885 B] `## 7. HTML APIs and Forms Grouping`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [1.532 B] `## 8. Native Media Elements`:** Diseño de interacción o estética de controles
- **(c) [1.436 B] `## 9. Dynamic Styles and Interactivity`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/performance/performance.md` — 21.118 B (a: 0, b: 12.511, c: 8.607)

- **(c) [15 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.777 B] `## Critical Rendering Path (CRP) Optimization`:** Criterio de arquitectura de rendimiento
- **(b) [3.105 B] `## Largest Contentful Paint (LCP) & Resource Fetching`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [2.380 B] `## Interaction to Next Paint (INP) & Main Thread Unblocking`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [745 B] `## Third-Party Script Management`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [3.055 B] `## CSS Rendering & Containment Optimization`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [2.347 B] `## Modern Image & Media Optimization`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [2.924 B] `## Service Workers & Caching Strategies`:** Criterio de arquitectura de rendimiento
- **(c) [1.159 B] `## Web Fonts Optimization`:** Criterio de arquitectura de rendimiento
- **(c) [1.732 B] `## Video Performance & Metrics`:** Criterio de arquitectura de rendimiento
- **(b) [879 B] `## JavaScript Code-Splitting`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`

#### `.agents/skills/modern-web-guidance/guides/ui-components/navigation-drawer.md` — 20.826 B (a: 0, b: 0, c: 20.826)

- **(c) [21 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.529 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [10.663 B] `## Implementation with `<dialog>``:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.277 B] `## Implementation for a drawer that also acts as a sidebar`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.336 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/interest-triggered-tooltips.md` — 20.315 B (a: 0, b: 0, c: 20.315)

- **(c) [336 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.115 B] `## Should you use a tooltip?`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [8.248 B] `## Creating the tooltip`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.092 B] `## Toggletips: an "i" or "?" button`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [9.524 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/expose-canvas-content-to-browser-features.md` — 20.075 B (a: 0, b: 0, c: 20.075)

- **(c) [697 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [12.473 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.268 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.706 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [931 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/interactive-content-in-3d-scenes.md` — 19.627 B (a: 0, b: 0, c: 19.627)

- **(c) [647 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [12.290 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.848 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.842 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/built-in-ai/language-model.md` — 19.418 B (a: 0, b: 0, c: 19.418)

- **(c) [245 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.029 B] `## 1. Getting Started and Hardware Requirements`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.489 B] `## 2. Core Prompting Capabilities`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.690 B] `## 3. Advanced Session Management`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.067 B] `## 4. Structured Output with JSON Schema`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [11.187 B] `## 5. Best Practices and Safety`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [711 B] `## 6. Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/built-in-ai/prompt-api.md` — 19.418 B (a: 0, b: 0, c: 19.418)

- **(c) [245 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.029 B] `## 1. Getting Started and Hardware Requirements`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.489 B] `## 2. Core Prompting Capabilities`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.690 B] `## 3. Advanced Session Management`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.067 B] `## 4. Structured Output with JSON Schema`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [11.187 B] `## 5. Best Practices and Safety`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [711 B] `## 6. Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/forms.md` — 19.384 B (a: 0, b: 7.355, c: 12.029)

- **(c) [9 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [3.326 B] `## 1. Semantic Structure and Form Element`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(b) [1.949 B] `## 2. Accessible Labeling and State`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(b) [2.080 B] `## 3. Autofill and Input Hints`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [2.513 B] `## 4. Constraints and Validation`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [944 B] `## 5. Responsive Design and Typography`:** Diseño de interacción o estética de controles
- **(c) [1.350 B] `## 6. Styling Form Controls`:** Diseño de interacción o estética de controles
- **(c) [893 B] `## 7. JavaScript and AJAX`:** Diseño de interacción o estética de controles
- **(c) [2.372 B] `## 8. Identity, Payments, and Advanced Security`:** Diseño de interacción o estética de controles
- **(c) [1.376 B] `## 9. Address Collection`:** Diseño de interacción o estética de controles
- **(c) [1.210 B] `## 10. Usability Testing and Analytics`:** Diseño de interacción o estética de controles
- **(c) [1.362 B] `## 11. Multi-Page Forms`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/icons.md` — 18.343 B (a: 0, b: 0, c: 18.343)

- **(c) [28 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.707 B] `## Choosing an Icon Technique`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.711 B] `## Primary Approach: CSS-Driven Icon Engine`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.158 B] `## Usage Examples`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.046 B] `## Working with SVG directly`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.693 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/navbar.md` — 18.277 B (a: 0, b: 0, c: 18.277)

- **(c) [1.176 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.206 B] `## Core Markup`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.383 B] `## Narrow Layout: Popover Navigation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.938 B] `## Wide Layout: Inline Navigation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.167 B] `## Nested Site Navigation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [462 B] `## Indicating the Current Page`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.120 B] `## Transitions and Accessibility`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.825 B] `## Fallbacks`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/quick-sign-ins.md` — 17.882 B (a: 0, b: 7.586, c: 10.296)

- **(c) [995 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.351 B] `## Recommended UX patterns and anti-patterns`:** Arquitectura o flujo de seguridad de producto
- **(c) [1.584 B] `## Privacy and security constraints`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(b) [2.103 B] `## Server-side setup`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [5.483 B] `## Client-side implementation`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [4.366 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/passkey-management.md` — 17.759 B (a: 0, b: 14.207, c: 3.552)

- **(c) [260 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [2.946 B] `## Server-Side Operations`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [2.399 B] `## Client-Side Management UI`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [6.742 B] `## Signal API Synchronization`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [2.120 B] `## Determine the passkey provider from AAGUID {: #aaguid }`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [3.292 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/validate-input-after-interaction.md` — 17.625 B (a: 0, b: 0, c: 17.625)

- **(c) [36 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [386 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.725 B] `## The Solution`:** Diseño de interacción o estética de controles
- **(c) [4.269 B] `## Implementation Guide`:** Diseño de interacción o estética de controles
- **(c) [4.317 B] `## Fallbacking & Browser Support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [6.892 B] `## Other Considerations`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/visual-design/export-html-media-from-canvas.md` — 17.553 B (a: 0, b: 0, c: 17.553)

- **(c) [869 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [12.407 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.839 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.706 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [732 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/dark-mode.md` — 17.170 B (a: 0, b: 0, c: 17.170)

- **(c) [346 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.562 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.335 B] `## Fine-grained browser UI customization`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [319 B] `## 4. Varying images for light and dark mode`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [274 B] `## JS-based theme detection`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [525 B] `## OPTIONAL: Implementing a color-scheme toggle`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [302 B] `## OPTIONAL: Component-specific overrides`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.076 B] `## Known issues to be aware of`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.431 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/drag-and-drop.md` — 16.814 B (a: 0, b: 0, c: 16.814)

- **(c) [1.493 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [5.574 B] `## Keep movement active while reordering`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.406 B] `## Scroll while dragging`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.893 B] `## Support keyboard reordering`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [448 B] `## Decide on fallback behavior`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.000 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/custom-text-decorations.md` — 16.762 B (a: 0, b: 0, c: 16.762)

- **(c) [924 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.977 B] `## Style the line`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.603 B] `## Control where the line is skipped`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.420 B] `## Trim or extend the line with an inset`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.701 B] `## Draw a custom line with a pseudo-element`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.028 B] `## Outline text with a box instead`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [996 B] `## Choose a technique`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [6.113 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/single-line-overflow.md` — 16.466 B (a: 0, b: 0, c: 16.466)

- **(c) [591 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [5.172 B] `## How to display truncated text`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.470 B] `## Reveal full text on demand`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.862 B] `## Detecting whether the text is truncated`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.371 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/app-menus.md` — 16.099 B (a: 0, b: 0, c: 16.099)

- **(c) [952 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.331 B] `## Structure`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.897 B] `## Keyboard and focus`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.070 B] `## Implementing the bar`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [963 B] `## Verify before finishing`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.886 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/carousel.md` — 15.462 B (a: 0, b: 0, c: 15.462)

- **(c) [303 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [964 B] `## Structure and accessibility`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [949 B] `## Scrolling and controls`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [644 B] `## Related patterns`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.050 B] `## Example: horizontal carousel`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.746 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.803 B] `## Controls and status updates`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.003 B] `## Looping (continuous navigation)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/pwa/install-web-app.md` — 15.335 B (a: 0, b: 0, c: 15.335)

- **(c) [327 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.224 B] `## Choose which install approach to use: HTML element or JavaScript method`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.188 B] `## Prepare the web app`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.407 B] `## Use the HTML `<install>` element`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.252 B] `## Use the JavaScript `navigator.install()` method`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.937 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/client-side-encryption.md` — 15.165 B (a: 0, b: 5.758, c: 9.407)

- **(c) [1.082 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [2.087 B] `## 1. Choose a KEM algorithm and generate a recipient key pair`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [2.009 B] `## 2. Export and import keys`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [1.662 B] `## 3. Encapsulate and decapsulate a shared key`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [2.519 B] `## 4. Encrypt and decrypt payloads (`'ChaCha20-Poly1305'` and `'AES-GCM'`)`:** Arquitectura o flujo de seguridad de producto
- **(c) [5.806 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/accordion.md` — 15.102 B (a: 0, b: 0, c: 15.102)

- **(c) [1.311 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.655 B] `## Exclusive accordions`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.212 B] `## Optional: Expand/Collapse All button`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.221 B] `## Styling`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [761 B] `## Excluding a `details` element’s contents from find-in-page`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.976 B] `## Custom accordion`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.966 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/copy-button.md` — 14.896 B (a: 0, b: 0, c: 14.896)

- **(c) [290 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [9.284 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.322 B] `## Fallbacks and browser support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/verify-email-ownership.md` — 14.874 B (a: 0, b: 10.201, c: 4.673)

- **(c) [1.631 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.896 B] `## 1. Enable the Origin Trial and Render the Verification Form`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [8.305 B] `## 2. Verify the Submitted Token on the Server`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [2.055 B] `## Best practices`:** Arquitectura o flujo de seguridad de producto
- **(c) [987 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/secure-external-subresources.md` — 14.841 B (a: 0, b: 0, c: 14.841)

- **(c) [743 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.983 B] `## 1. Generate cryptographic integrity digests for immutable assets`:** Arquitectura o flujo de seguridad de producto
- **(c) [2.715 B] `## 2. Secure HTML scripts, stylesheets, and preloads`:** Arquitectura o flujo de seguridad de producto
- **(c) [3.561 B] `## 3. Secure CSS images, fonts, and imported stylesheets with `url()` modifiers`:** Arquitectura o flujo de seguridad de producto
- **(c) [4.839 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/swipe-to-reveal.md` — 14.518 B (a: 0, b: 0, c: 14.518)

- **(c) [800 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [8.586 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.346 B] `## Best practices and pitfalls`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.274 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [742 B] `## Fallback`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.770 B] `## Progressive enhancement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/consistent-cross-document-transitions.md` — 14.282 B (a: 0, b: 0, c: 14.282)

- **(c) [41 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [582 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.497 B] `## The Solution`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [8.969 B] `## Implementation Guide`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.528 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [814 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [851 B] `## Other Considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/forms/required-field-feedback.md` — 14.251 B (a: 0, b: 0, c: 14.251)

- **(c) [27 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [211 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.434 B] `## The Solution`:** Diseño de interacción o estética de controles
- **(c) [7.574 B] `## Implementation Guide`:** Diseño de interacción o estética de controles
- **(c) [4.317 B] `## Fallbacking & Browser Support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [688 B] `## Other Considerations`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/ui-components/persistent-toast-notifications.md` — 14.092 B (a: 0, b: 0, c: 14.092)

- **(c) [296 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [740 B] `## When to use`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [4.355 B] `## Implementation guidelines`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [915 B] `## Optional: Usability & accessibility improvements`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.786 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/style-parent-with-has.md` — 13.964 B (a: 0, b: 0, c: 13.964)

- **(c) [58 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [312 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [493 B] `## The Solution`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.032 B] `## Implementation Guide`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [6.111 B] `## Fallbacking & Browser Support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [5.958 B] `## Other Considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/accessibility/accessible-error-announcement.md` — 13.642 B (a: 0, b: 7.199, c: 6.443)

- **(c) [33 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [490 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.604 B] `## The Solution`:** Criterio de accesibilidad y experiencia de usuario
- **(b) [7.199 B] `## Implementation Guide`:** Reglas DOM/ARIA/foco/escala verificables con `axe-core` / Biome a11y / tests Vitest+RTL en `web/`
- **(c) [4.316 B] `## Fallbacking & Browser Support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/restrict-outbound-connections.md` — 13.539 B (a: 0, b: 0, c: 13.539)

- **(c) [838 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.161 B] `## How to implement`:** Arquitectura o flujo de seguridad de producto
- **(c) [4.877 B] `## Example code`:** Arquitectura o flujo de seguridad de producto
- **(c) [2.002 B] `## Best practices`:** Arquitectura o flujo de seguridad de producto
- **(c) [2.661 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/apply-webgl-shaders.md` — 13.404 B (a: 0, b: 0, c: 13.404)

- **(c) [552 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [9.289 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.267 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.296 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/forms/select-menu-interaction.md` — 13.181 B (a: 0, b: 0, c: 13.181)

- **(c) [27 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [367 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.209 B] `## The Solution`:** Diseño de interacción o estética de controles
- **(c) [1.157 B] `## Implementation Guide`:** Diseño de interacción o estética de controles
- **(c) [4.317 B] `## Fallbacking & Browser Support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [6.104 B] `## Other Considerations`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/security/validate-origins.md` — 13.018 B (a: 0, b: 4.506, c: 8.512)

- **(c) [1.535 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.238 B] `## Choosing the right comparison for your scenario`:** Arquitectura o flujo de seguridad de producto
- **(b) [2.671 B] `## 1. Verify Exact Origins for Privileged Actions (`Origin.from()` and `isSameOrigin()`)`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [1.328 B] `## 2. Validate Cross-Subdomain Redirects and Links (`isSameSite()`)`:** Arquitectura o flujo de seguridad de producto
- **(b) [1.835 B] `## 3. Distinguish and Pin Opaque Origins (`origin.opaque` and `Origin.from(event)`)`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [987 B] `## Best practices`:** Arquitectura o flujo de seguridad de producto
- **(c) [3.424 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/sms-otp-form.md` — 12.806 B (a: 0, b: 2.753, c: 10.053)

- **(c) [1.318 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [592 B] `## Security considerations`:** Diseño de interacción o estética de controles
- **(b) [2.753 B] `## Semantic form markup`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [1.137 B] `## Origin-bound SMS message format`:** Diseño de interacción o estética de controles
- **(c) [3.175 B] `## Integrating the WebOTP API into your verification flow`:** Diseño de interacción o estética de controles
- **(c) [1.458 B] `## Cross-origin iframe verification`:** Diseño de interacción o estética de controles
- **(c) [2.373 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/breadcrumbs.md` — 12.640 B (a: 0, b: 0, c: 12.640)

- **(c) [214 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.027 B] `## 1. Semantics`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.648 B] `## 2. Styling`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.026 B] `## 3. Optional UX enhancements`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.725 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/local-network-access.md` — 12.618 B (a: 0, b: 0, c: 12.618)

- **(c) [2.683 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [7.963 B] `## Implementation Steps`:** Arquitectura o flujo de seguridad de producto
- **(c) [1.972 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/css.md` — 12.546 B (a: 0, b: 0, c: 12.546)

- **(c) [1.477 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.234 B] `## 1. Foundations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.180 B] `## 2. Inheritance and The Cascade`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.069 B] `## 3. Selectors and scoping`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [162 B] `## 4. Interactivity`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.890 B] `## 5. Design Tokens and Theming`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [326 B] `## 6. Responsive design`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [185 B] `## 7. Typography`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [275 B] `## 8. Visual effects`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [247 B] `## 9. Shapes`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [255 B] `## 10. Transitions & animations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [246 B] `## 11. Generated content`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/performance/out-of-order-html-streaming.md` — 12.432 B (a: 0, b: 0, c: 12.432)

- **(c) [388 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [515 B] `## Quick Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [686 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [4.620 B] `## Accessibility Considerations`:** Criterio de arquitectura de rendimiento
- **(c) [3.925 B] `## Implementation Details`:** Criterio de arquitectura de rendimiento
- **(c) [469 B] `## Use Case Reference Matrix`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [863 B] `## Anti-Patterns & Warnings (DO NOT DO THIS)`:** Criterio de arquitectura de rendimiento
- **(c) [966 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/dialog.md` — 12.398 B (a: 0, b: 0, c: 12.398)

- **(c) [10 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [223 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [3.210 B] `## Choose the overlay type`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [507 B] `## Choose how it can be dismissed`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.550 B] `## Guidelines`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.898 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/scrollability-affordance-hints.md` — 12.224 B (a: 0, b: 0, c: 12.224)

- **(c) [34 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [543 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [875 B] `## Choosing between a shadow and a fade`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.834 B] `## Shadows`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.599 B] `## Fades`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [775 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.564 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/scoped-component-transitions.md` — 12.024 B (a: 0, b: 0, c: 12.024)

- **(c) [728 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.206 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.447 B] `## Example`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.238 B] `## Running an outer transition`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.675 B] `## Constraints & Accessibility`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.730 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/autofill-sign-up-form.md` — 11.864 B (a: 0, b: 0, c: 11.864)

- **(c) [496 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [11.368 B] `## How to implement`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/security/passkey-authentication.md` — 11.774 B (a: 0, b: 9.214, c: 2.560)

- **(c) [223 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [2.396 B] `## Server-Side`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [6.818 B] `## Client-Side Logic`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [2.337 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/interaction-paint-timing.md` — 11.508 B (a: 0, b: 7.626, c: 3.882)

- **(c) [1.355 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [7.626 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [1.181 B] `## Best practices`:** Criterio de arquitectura de rendimiento
- **(c) [1.346 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/persistent-app-tours.md` — 11.505 B (a: 0, b: 0, c: 11.505)

- **(c) [681 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.454 B] `## Recommended Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [579 B] `## Implementation Guidelines`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.695 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [6.096 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/privacy/privacy.md` — 11.213 B (a: 0, b: 0, c: 11.213)

- **(c) [475 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.350 B] `## High-Level Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [9.388 B] `## Detailed Guidelines`:** Principios de privacidad y transparencia

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/scroll-snap-realtime-feedback.md` — 10.983 B (a: 0, b: 0, c: 10.983)

- **(c) [34 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [434 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [3.573 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.249 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.693 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/animate-to-from-top-layer.md` — 10.942 B (a: 0, b: 0, c: 10.942)

- **(c) [491 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [969 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.743 B] `## Example`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.034 B] `## Constraints & Accessibility`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [6.705 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/progress.md` — 10.867 B (a: 0, b: 0, c: 10.867)

- **(c) [432 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [583 B] `## Progress bar or progress ring?`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [451 B] `## Markup`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [809 B] `## What type of customization is needed?`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [7.534 B] `## Fully custom styling`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.058 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/autofill-sign-in-form.md` — 10.767 B (a: 0, b: 0, c: 10.767)

- **(c) [496 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [10.271 B] `## How to implement`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/forms/rich-media-picker.md` — 10.728 B (a: 0, b: 0, c: 10.728)

- **(c) [580 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.147 B] `## How to Implement`:** Diseño de interacción o estética de controles
- **(c) [2.669 B] `## Example Code: Rich Role Picker`:** Diseño de interacción o estética de controles
- **(c) [1.210 B] `## Strategic Implementation & Best Practices`:** Diseño de interacción o estética de controles
- **(c) [3.969 B] `## Accessibility considerations`:** Diseño de interacción o estética de controles
- **(c) [1.153 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/calculate-with-intrinsic-sizes.md` — 10.671 B (a: 0, b: 0, c: 10.671)

- **(c) [404 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [912 B] `## Implementation Steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.246 B] `## Basic Syntax`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.136 B] `## Use Cases`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [854 B] `## Critical Considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.119 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/passkey-registration.md` — 10.583 B (a: 0, b: 7.590, c: 2.993)

- **(c) [185 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.192 B] `## Database Requirements`:** Arquitectura o flujo de seguridad de producto
- **(b) [3.388 B] `## Server-Side`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [4.202 B] `## Client-Side Logic`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [1.616 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/carousel-slide-effects.md` — 10.358 B (a: 0, b: 0, c: 10.358)

- **(c) [495 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.173 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.197 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.802 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.691 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/digital-signatures.md` — 10.172 B (a: 0, b: 4.818, c: 5.354)

- **(c) [522 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.433 B] `## 1. Choose an algorithm and generate a key pair`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [1.642 B] `## 2. Export and import keys`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [1.743 B] `## 3. Sign and verify payloads`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [4.832 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/viewport-aware-dropdowns.md` — 10.157 B (a: 0, b: 0, c: 10.157)

- **(c) [4.061 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [6.096 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/scroll-entry-exit-effects.md` — 10.057 B (a: 0, b: 0, c: 10.057)

- **(c) [400 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.627 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.189 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.754 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.087 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/user-experience/natural-interactions.md` — 9.981 B (a: 0, b: 0, c: 9.981)

- **(c) [210 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [6.790 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.981 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/autofill-payment-form.md` — 9.970 B (a: 0, b: 0, c: 9.970)

- **(c) [418 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [8.505 B] `## How to implement`:** Diseño de interacción o estética de controles
- **(c) [1.047 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/js/capture-location-agnostic-data.md` — 9.882 B (a: 0, b: 0, c: 9.882)

- **(c) [1.582 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [5.201 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.141 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [958 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/SKILL.md` — 9.793 B (a: 0, b: 0, c: 9.793)

- **(c) [1.226 B] `(intro / frontmatter)`:** Flujo de trabajo y criterio del agente al usar el skill pack
- **(c) [4.192 B] `## Primary Workflow`:** Flujo de trabajo y criterio del agente al usar el skill pack
- **(c) [1.432 B] `## Alternative flow: Modernize an existing codebase`:** Flujo de trabajo y criterio del agente al usar el skill pack
- **(c) [756 B] `## Using npx / pnpx`:** Flujo de trabajo y criterio del agente al usar el skill pack
- **(c) [929 B] `## Guidelines`:** Flujo de trabajo y criterio del agente al usar el skill pack
- **(c) [1.258 B] `## Interpreting Browser Support & Fallbacks`:** Flujo de trabajo y criterio del agente al usar el skill pack

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/parallax-scroll-effects.md` — 9.753 B (a: 0, b: 0, c: 9.753)

- **(c) [492 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.822 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [783 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.754 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.902 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/component-specific-light-dark-theme.md` — 9.737 B (a: 0, b: 0, c: 9.737)

- **(c) [882 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.045 B] `## When to change colors vs. when to force `color-scheme`?`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [887 B] `## Basic implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [548 B] `## Best practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.471 B] `## Known issues to be aware of`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.904 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/lazy-load-video-and-audio.md` — 9.561 B (a: 0, b: 4.547, c: 5.014)

- **(c) [769 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.707 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [2.840 B] `## Example code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [1.206 B] `## Best practices`:** Criterio de arquitectura de rendimiento
- **(c) [3.039 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/html/custom-elements.md` — 9.472 B (a: 0, b: 8.061, c: 1.411)

- **(c) [231 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.878 B] `## Lifecycle: the parts that get implemented wrong`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(b) [1.744 B] `## Upgrade timing and `:defined``:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(b) [2.456 B] `## Attribute ⇄ property reflection`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(b) [1.983 B] `## Custom states`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [1.180 B] `## Naming conventions`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/2d-panning.md` — 9.427 B (a: 0, b: 0, c: 9.427)

- **(c) [1.162 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.268 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.243 B] `## Example Code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.671 B] `## Best Practices & Constraints`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [4.083 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/dark-mode-toggle.md` — 9.388 B (a: 0, b: 0, c: 9.388)

- **(c) [495 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [847 B] `## Persistent toggle, settings control, or no toggle at all?`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.490 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.556 B] `## User Interface`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/scrollytelling.md` — 9.013 B (a: 0, b: 0, c: 9.013)

- **(c) [503 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.878 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.444 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.057 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.131 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/identify-inp-causes.md` — 8.912 B (a: 0, b: 3.215, c: 5.697)

- **(c) [2.803 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [359 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [2.856 B] `## Get attributions for INP interactions using web-vitals library`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [1.290 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [1.604 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/html/styling-web-components.md` — 8.891 B (a: 0, b: 0, c: 8.891)

- **(c) [234 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [900 B] `## `:host`, `:host()`, `:host-context()``:** Diseño de interacción o estética de controles
- **(c) [1.274 B] `## Inherited properties and custom properties cross the boundary`:** Diseño de interacción o estética de controles
- **(c) [567 B] `## `::slotted()`: styling projected Light DOM`:** Diseño de interacción o estética de controles
- **(c) [863 B] `## `::part()` and `exportparts`: expose internals for theming`:** Diseño de interacción o estética de controles
- **(c) [1.796 B] `## Forwarding styles to a wrapped native element`:** Diseño de interacción o estética de controles
- **(c) [1.125 B] `## `:state()`: style the component's own states`:** Diseño de interacción o estética de controles
- **(c) [1.037 B] `## `@layer` and container queries inside components`:** Diseño de interacción o estética de controles
- **(c) [1.095 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/animated-select-picker.md` — 8.748 B (a: 0, b: 0, c: 8.748)

- **(c) [659 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.174 B] `## How to Implement`:** Diseño de interacción o estética de controles
- **(c) [4.224 B] `## Example Code: Smooth Select Scale and Fade`:** Diseño de interacción o estética de controles
- **(c) [1.538 B] `## Strategic Implementation & Best Practices`:** Diseño de interacción o estética de controles
- **(c) [1.153 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/flicker-free-client-side-ab-testing.md` — 8.671 B (a: 0, b: 0, c: 8.671)

- **(c) [40 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [631 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.211 B] `## The Solution`:** Criterio de arquitectura de rendimiento
- **(c) [2.720 B] `## Implementation Guide`:** Criterio de arquitectura de rendimiento
- **(c) [1.000 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [2.100 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [969 B] `## Other Considerations`:** Criterio de arquitectura de rendimiento

#### `.agents/skills/modern-web-guidance/guides/forms/brand-consistent-forms.md` — 8.556 B (a: 0, b: 0, c: 8.556)

- **(c) [598 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [479 B] `## How to Implement`:** Diseño de interacción o estética de controles
- **(c) [1.065 B] `## Example Code: Brand-Consistent Form Controls`:** Diseño de interacción o estética de controles
- **(c) [1.085 B] `## Strategic Implementation & Best Practices`:** Diseño de interacción o estética de controles
- **(c) [5.329 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/same-document-transitions.md` — 8.485 B (a: 0, b: 0, c: 8.485)

- **(c) [29 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [446 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [578 B] `## The Solution`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.597 B] `## Implementation Guide`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.243 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [592 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/user-experience/content-first-noise-reduction.md` — 8.475 B (a: 0, b: 0, c: 8.475)

- **(c) [178 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.409 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.888 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/js/calculate-event-differentials.md` — 8.465 B (a: 0, b: 0, c: 8.465)

- **(c) [724 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.343 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.209 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.189 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/position-aware-tooltips.md` — 8.460 B (a: 0, b: 0, c: 8.460)

- **(c) [755 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [267 B] `## The problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.382 B] `## The solution: Anchored Container Queries`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [474 B] `## 4. Styling the container itself`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [692 B] `## 5. Styling the inner container (optional)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [409 B] `## Best practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [796 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.685 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/card.md` — 8.413 B (a: 0, b: 0, c: 8.413)

- **(c) [16 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [230 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [789 B] `## Guidelines`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.798 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.580 B] `## Interaction models`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/custom-button-actions.md` — 8.363 B (a: 0, b: 0, c: 8.363)

- **(c) [448 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [714 B] `## Implementation steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.794 B] `## Example: Custom Animation Controls`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [643 B] `## Key constraints`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [851 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.913 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/overflow-clipping-control.md` — 8.248 B (a: 0, b: 0, c: 8.248)

- **(c) [981 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.374 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.738 B] `## Example Code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [974 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.181 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/wasm/cpp-on-the-web.md` — 8.186 B (a: 0, b: 0, c: 8.186)

- **(c) [177 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.628 B] `## 1. Recommended Emscripten Compilation Flags`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.068 B] `## 2. JavaScript-WebAssembly Boundary Efficiency`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.339 B] `## 3. Avoid Blocking the Main Thread`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [852 B] `## 4. Test Runtime Execution and Memory Limits`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [329 B] `## 5. Avoid Dynamic Linking if Possible`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [793 B] `## 6. Porting Existing C/C++ Libraries and Build Integration`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/security/passkey-conditional-create.md` — 8.040 B (a: 0, b: 0, c: 8.040)

- **(c) [243 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [571 B] `## The Right Trigger Moment`:** Arquitectura o flujo de seguridad de producto
- **(c) [2.604 B] `## Implementation Steps`:** Arquitectura o flujo de seguridad de producto
- **(c) [2.282 B] `## Code Example`:** Arquitectura o flujo de seguridad de producto
- **(c) [2.340 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/custom-select-picker-layouts.md` — 8.000 B (a: 0, b: 0, c: 8.000)

- **(c) [588 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.358 B] `## How to Implement`:** Diseño de interacción o estética de controles
- **(c) [1.903 B] `## Accessibility`:** Diseño de interacción o estética de controles
- **(c) [1.151 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/sortable-table.md` — 7.893 B (a: 0, b: 0, c: 7.893)

- **(c) [759 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.254 B] `## Header markup`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.273 B] `## Wire buttons with invoker commands`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.111 B] `## Compare values correctly`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [656 B] `## Reorder the existing rows`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [972 B] `## Optionally animate the reorder`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [291 B] `## Narrow screens`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [474 B] `## Common mistakes`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.103 B] `## Fallbacks`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/animate-element-entry-exit.md` — 7.840 B (a: 0, b: 0, c: 7.840)

- **(c) [325 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.644 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.095 B] `## Constraints & Accessibility`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [3.776 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/motion.md` — 7.787 B (a: 0, b: 0, c: 7.787)

- **(c) [538 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [955 B] `## Performance`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.558 B] `## Accessibility`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.736 B] `## Working with animation and transition events in JavaScript`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/declarative-dialog-popover-control.md` — 7.742 B (a: 0, b: 0, c: 7.742)

- **(c) [664 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.790 B] `## Implementing Declarative Popovers`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [783 B] `## Implementing Declarative Modal Dialogs`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [4.505 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/carousel-snap-highlights.md` — 7.678 B (a: 0, b: 0, c: 7.678)

- **(c) [6.079 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.599 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/scroll-completion-effects.md` — 7.630 B (a: 0, b: 0, c: 7.630)

- **(c) [1.063 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [567 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.444 B] `## Interrupted Scrolls & Focus Management`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.240 B] `## Constraints & Best Practices`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [837 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.479 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/trusted-types.md` — 7.437 B (a: 0, b: 5.946, c: 1.491)

- **(c) [608 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [5.946 B] `## Key Implementation Details`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [883 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/built-in-ai/translator.md` — 7.402 B (a: 0, b: 0, c: 7.402)

- **(c) [311 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [872 B] `## Prerequisites & Requirements`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.453 B] `## Implementation & Code Samples`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [889 B] `## Supported Languages`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [386 B] `## Security & Performance`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.491 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/improve-next-page-load-performance.md` — 7.337 B (a: 0, b: 0, c: 7.337)

- **(c) [312 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [952 B] `## How it works`:** Criterio de arquitectura de rendimiento
- **(c) [1.369 B] `## When to use it`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.104 B] `## How to use it`:** Criterio de arquitectura de rendimiento
- **(c) [2.146 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [454 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/shaped-cutouts.md` — 7.311 B (a: 0, b: 0, c: 7.311)

- **(c) [18 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [802 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [5.628 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [863 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/contrast-color.md` — 7.263 B (a: 0, b: 0, c: 7.263)

- **(c) [489 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [718 B] `## Determine optimal text color`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.026 B] `## Integrate with theming`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [5.030 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/accessibility/respect-os-text-scale.md` — 7.224 B (a: 0, b: 5.990, c: 1.234)

- **(c) [39 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [713 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(b) [5.990 B] `## Implementation`:** Reglas DOM/ARIA/foco/escala verificables con `axe-core` / Biome a11y / tests Vitest+RTL en `web/`
- **(c) [482 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/shrinking-header-on-scroll.md` — 7.191 B (a: 0, b: 0, c: 7.191)

- **(c) [510 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.398 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [202 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.431 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.650 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/progress-ring.md` — 7.080 B (a: 0, b: 0, c: 7.080)

- **(c) [1.046 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.119 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.915 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/dynamic-sort.md` — 7.039 B (a: 0, b: 0, c: 7.039)

- **(c) [313 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.169 B] `## Reorder the existing nodes`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.394 B] `## Optionally animate the reorder with view transitions`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.330 B] `## Announce the change once`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [672 B] `## Performance on large lists`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.161 B] `## Fallbacks`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/scrollspy.md` — 7.036 B (a: 0, b: 0, c: 7.036)

- **(c) [610 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.078 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.709 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.004 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [910 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.725 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/drag.md` — 6.996 B (a: 0, b: 0, c: 6.996)

- **(c) [222 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [820 B] `## Use a dedicated handle`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.238 B] `## Preserve pointer position and reachability`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [303 B] `## Provide keyboard movement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [583 B] `## Dialog-specific note`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.060 B] `## Accessibility requirements`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [770 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/search-hidden-content.md` — 6.967 B (a: 0, b: 0, c: 6.967)

- **(c) [1.052 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.177 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.569 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [808 B] `## Best practices for `hidden="until-found"``:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.361 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/spatial-navigation.md` — 6.937 B (a: 0, b: 0, c: 6.937)

- **(c) [6.937 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/state-aware-sticky-headers.md` — 6.885 B (a: 0, b: 0, c: 6.885)

- **(c) [356 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [6.529 B] `## Implementation Steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/html/web-components.md` — 6.804 B (a: 0, b: 0, c: 6.804)

- **(c) [470 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.832 B] `## Decide whether you even need a custom element`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.104 B] `## Match the tool to the codebase`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.216 B] `## Cross-cutting rules`:** Diseño de interacción o estética de controles
- **(c) [1.182 B] `## Use-case guide matrix`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/scroll-progress-indicator.md` — 6.774 B (a: 0, b: 0, c: 6.774)

- **(c) [361 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [849 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.450 B] `## Example code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.669 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.445 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/js/sort-high-precision-timestamps.md` — 6.708 B (a: 0, b: 0, c: 6.708)

- **(c) [1.255 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.169 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.689 B] `## Example Code: Sorting High-Precision Timestamps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.637 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [958 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/slider.md` — 6.692 B (a: 0, b: 0, c: 6.692)

- **(c) [33 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [938 B] `## Use the native range input`:** Diseño de interacción o estética de controles
- **(c) [507 B] `## Choose the styling approach`:** Diseño de interacción o estética de controles
- **(c) [3.001 B] `## Style the track and thumb`:** Diseño de interacción o estética de controles
- **(c) [518 B] `## Style the active track`:** Diseño de interacción o estética de controles
- **(c) [245 B] `## Limitations`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.450 B] `## Fallbacks`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/batch-analytics-events.md` — 6.594 B (a: 0, b: 2.909, c: 3.685)

- **(c) [701 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.007 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [1.902 B] `## Example code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [725 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [2.259 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/equal-width-text-lines.md` — 6.541 B (a: 0, b: 0, c: 6.541)

- **(c) [428 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.387 B] `## Basic implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.132 B] `## Visual design`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.594 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/highlight-text-ranges.md` — 6.525 B (a: 0, b: 0, c: 6.525)

- **(c) [346 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.697 B] `## Core implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.701 B] `## Accessibility`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.781 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/passkey-reauthentication.md` — 6.512 B (a: 0, b: 3.683, c: 2.829)

- **(c) [235 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [249 B] `## Delta Flow Architecture`:** Arquitectura o flujo de seguridad de producto
- **(b) [1.595 B] `## Server-Side`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(b) [2.088 B] `## Client-Side Flow Deltas`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [2.345 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/ime-safe-enter-submit.md` — 6.440 B (a: 0, b: 0, c: 6.440)

- **(c) [1.253 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.451 B] `## Implementation strategy`:** Diseño de interacción o estética de controles
- **(c) [357 B] `## Accessibility and testing`:** Diseño de interacción o estética de controles
- **(c) [3.379 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/defer-rendering-heavy-content.md` — 6.418 B (a: 0, b: 3.347, c: 3.071)

- **(c) [582 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [886 B] `## When to use which`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(b) [2.377 B] `## How to implement `content-visibility: auto``:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [970 B] `## How to implement `content-visibility: hidden``:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [763 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [840 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/webmcp/agentic-forms.md` — 6.382 B (a: 0, b: 0, c: 6.382)

- **(c) [686 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.535 B] `## Form Attributes`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [869 B] `## Handling Submissions in JavaScript`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [844 B] `## Lifecycle Events`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [515 B] `## Visual Feedback (CSS)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [592 B] `## Form Suitability (When to Avoid)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [421 B] `## When to use toolautosubmit`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [578 B] `## When to omit toolautosubmit`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [342 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/group-element-transitions.md` — 6.365 B (a: 0, b: 0, c: 6.365)

- **(c) [632 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.663 B] `## Implementation steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.070 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/built-in-ai/summarizer.md` — 6.360 B (a: 0, b: 0, c: 6.360)

- **(c) [325 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.036 B] `## Getting Started`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.564 B] `## API Functions & Configuration`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [596 B] `## Summarization Methods`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [331 B] `## Security and Permissions`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.508 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/user-experience/form-factor-adaptation.md` — 6.122 B (a: 0, b: 0, c: 6.122)

- **(c) [428 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [5.151 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [543 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/form-fields-automatically-fit-contents.md` — 6.042 B (a: 0, b: 0, c: 6.042)

- **(c) [6.042 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/ui-components/spinner.md` — 6.025 B (a: 0, b: 0, c: 6.025)

- **(c) [933 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.938 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.154 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/js/support-global-calendar-systems.md` — 5.961 B (a: 0, b: 0, c: 5.961)

- **(c) [669 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.139 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.742 B] `## Example Code: Converting and Iterating Calendars`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.453 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [958 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/physics-based-easing.md` — 5.954 B (a: 0, b: 0, c: 5.954)

- **(c) [5.954 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/css/design-token-reactivity.md` — 5.922 B (a: 0, b: 0, c: 5.922)

- **(c) [27 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [716 B] `## Background & Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.219 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.960 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-components/checkbox.md` — 5.878 B (a: 0, b: 0, c: 5.878)

- **(c) [435 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [385 B] `## Native customization with `accent-color``:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.067 B] `## Fully custom styling with `appearance: none``:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [664 B] `## The indeterminate state`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.735 B] `## Accessibility and interaction`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [592 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/interactive-content-reveal.md` — 5.846 B (a: 0, b: 0, c: 5.846)

- **(c) [312 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.089 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.445 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/full-session-analytics.md` — 5.842 B (a: 0, b: 1.705, c: 4.137)

- **(c) [714 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [542 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [1.163 B] `## Example code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [733 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [2.690 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/animate-to-intrinsic-sizes.md` — 5.809 B (a: 0, b: 0, c: 5.809)

- **(c) [343 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [790 B] `## Implementation steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [736 B] `## Example: Generic Expansion Pattern`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [371 B] `## Example: Calculated Intrinsic Inline-Size`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.797 B] `## Example: Transition from Intrinsic to Fixed`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [755 B] `## Key constraints`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.017 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/branded-select-styling.md` — 5.785 B (a: 0, b: 0, c: 5.785)

- **(c) [748 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.032 B] `## How to Implement`:** Diseño de interacción o estética de controles
- **(c) [1.555 B] `## Example Code: Branded Courier Select`:** Diseño de interacción o estética de controles
- **(c) [1.297 B] `## Strategic Implementation & Best Practices`:** Diseño de interacción o estética de controles
- **(c) [1.153 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/atrule-support-conditionals.md` — 5.775 B (a: 0, b: 0, c: 5.775)

- **(c) [806 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.209 B] `## Detecting support for at-rules when `@supports at-rule()` isn’t appropriate { #detecting-at-rules-without-supports-at-rule }`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [760 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/security/sanitize-untrusted-html.md` — 5.745 B (a: 0, b: 0, c: 5.745)

- **(c) [579 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [756 B] `## 1. Safely Inserting HTML with `setHTML()``:** Arquitectura o flujo de seguridad de producto
- **(c) [1.296 B] `## 2. Using Custom Sanitizer Configurations`:** Arquitectura o flujo de seguridad de producto
- **(c) [789 B] `## 3. Parsing User Input with `Document.parseHTML()``:** Arquitectura o flujo de seguridad de producto
- **(c) [2.325 B] `## Fallbacks & browser support for Sanitizer API`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/conditional-async-dependencies.md` — 5.418 B (a: 0, b: 0, c: 5.418)

- **(c) [5.418 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/css/content-based-styling.md` — 5.341 B (a: 0, b: 0, c: 5.341)

- **(c) [5.341 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/css/usage-aware-component-variations.md` — 5.270 B (a: 0, b: 0, c: 5.270)

- **(c) [1.030 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [561 B] `## When to use this guide`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [864 B] `## Choosing the right tool`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [759 B] `## Implementation Directives`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [705 B] `## Implementation Example`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.351 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/html/accessible-web-components.md` — 5.239 B (a: 0, b: 2.616, c: 2.623)

- **(c) [399 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.374 B] `## Default semantics via the ElementInternals ARIA mixin`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [1.276 B] `## Focus management and `delegatesFocus``:** Diseño de interacción o estética de controles
- **(b) [1.242 B] `## ARIA relationships across shadow roots`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [948 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/directional-navigation-transitions.md` — 5.225 B (a: 0, b: 0, c: 5.225)

- **(c) [5.225 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/visual-design/improve-text-layout-and-legibility.md` — 5.209 B (a: 0, b: 0, c: 5.209)

- **(c) [761 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.448 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/pull-to-reveal.md` — 5.144 B (a: 0, b: 0, c: 5.144)

- **(c) [841 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.136 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [800 B] `## Example Code: Pull to Reveal Search`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.432 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [935 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/efficient-background-processing.md` — 5.141 B (a: 0, b: 0, c: 5.141)

- **(c) [166 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.234 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [3.741 B] `## Implementation`:** Criterio de arquitectura de rendimiento

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/prevent-page-scroll-under-modal-dialog.md` — 5.089 B (a: 0, b: 0, c: 5.089)

- **(c) [1.061 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [715 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [495 B] `## Example Code`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.041 B] `## Best Practices & Constraints`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.777 B] `## Fallback Strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/html/form-associated-custom-elements.md` — 5.012 B (a: 0, b: 0, c: 5.012)

- **(c) [3.646 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [767 B] `## Accessibility considerations`:** Diseño de interacción o estética de controles
- **(c) [599 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/autofill-address-form.md` — 5.009 B (a: 0, b: 0, c: 5.009)

- **(c) [269 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.740 B] `## How to implement`:** Diseño de interacción o estética de controles

#### `.agents/skills/modern-web-guidance/guides/security/passkeys.md` — 4.973 B (a: 0, b: 1.272, c: 3.701)

- **(c) [208 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.272 B] `## 1. Core Prerequisites for Passkeys`:** Validación de orígenes, headers/CSP o primitivas WebCrypto verificables con tests unitarios/seguridad en `web/` o `server/`
- **(c) [720 B] `## 2. The AAGUID UX Caveat`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [765 B] `## 3. Decoupled Library Recommendations`:** Arquitectura o flujo de seguridad de producto
- **(c) [2.008 B] `## 4. Use Case Reference Matrix`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/interest-triggered-action-previews.md` — 4.970 B (a: 0, b: 0, c: 4.970)

- **(c) [650 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [4.320 B] `## How to implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/css/child-state-based-styling.md` — 4.969 B (a: 0, b: 0, c: 4.969)

- **(c) [892 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.304 B] `## Implementing state-based container styling`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.773 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/scroll-snap-state-sync.md` — 4.954 B (a: 0, b: 0, c: 4.954)

- **(c) [441 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.468 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.530 B] `## Accessibility`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.515 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/precise-text-alignment.md` — 4.872 B (a: 0, b: 0, c: 4.872)

- **(c) [26 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [748 B] `## The Problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.008 B] `## The Solution`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.741 B] `## Implementation Guide`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.011 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [338 B] `## Other Considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/performance/detect-initial-visibility-state.md` — 4.675 B (a: 0, b: 0, c: 4.675)

- **(c) [4.675 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/performance/optimize-image-priority.md` — 4.592 B (a: 0, b: 2.547, c: 2.045)

- **(c) [533 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [1.397 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [1.150 B] `## Example code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [1.091 B] `## Best practices`:** Criterio de arquitectura de rendimiento
- **(c) [421 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/responsive-table.md` — 4.556 B (a: 0, b: 0, c: 4.556)

- **(c) [323 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.165 B] `## Recommended Approach`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [3.068 B] `## Implementation Steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/cross-document-transitions.md` — 4.555 B (a: 0, b: 0, c: 4.555)

- **(c) [4.555 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/visual-design/color.md` — 4.481 B (a: 0, b: 0, c: 4.481)

- **(c) [9 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [3.543 B] `## Accessible color`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [929 B] `## Generating tints`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/webmcp/webmcp.md` — 4.369 B (a: 0, b: 0, c: 4.369)

- **(c) [784 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [527 B] `## Quick Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.565 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [493 B] `## Implementation Status`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/performance/identify-heavy-scripts.md` — 4.333 B (a: 0, b: 2.372, c: 1.961)

- **(c) [1.185 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [2.372 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [331 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [445 B] `## Browser support and fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/light-dismiss-a-dialog.md` — 4.244 B (a: 0, b: 0, c: 4.244)

- **(c) [282 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [897 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [437 B] `## Example`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.194 B] `## Constraints & Accessibility`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.434 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/browser-ui-theming.md` — 4.231 B (a: 0, b: 0, c: 4.231)

- **(c) [4.231 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/js/coordinate-global-events.md` — 4.045 B (a: 0, b: 0, c: 4.045)

- **(c) [407 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.739 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [942 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [957 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/reduce-style-repetition.md` — 4.011 B (a: 0, b: 0, c: 4.011)

- **(c) [391 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [922 B] `## The `@function` Syntax`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.223 B] `## Practical Examples`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.475 B] `## Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/html/shadow-dom.md` — 3.922 B (a: 0, b: 1.553, c: 2.369)

- **(c) [286 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [644 B] `## Attaching a shadow root`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [999 B] `## Templates: construct the tree efficiently`:** Diseño de interacción o estética de controles
- **(c) [1.084 B] `## Slots: the parts that surprise people`:** Diseño de interacción o estética de controles
- **(b) [909 B] `## Loading stylesheets into a shadow root`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/move-dom-element-without-losing-state.md` — 3.855 B (a: 0, b: 0, c: 3.855)

- **(c) [568 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [564 B] `## Moving an element with state`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [636 B] `## Moving custom elements (Web Components)`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [864 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.223 B] `## Accessibility considerations`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/visual-design/visually-texture-content.md` — 3.814 B (a: 0, b: 0, c: 3.814)

- **(c) [28 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [385 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.417 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [984 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/faster-spa-view-transitions.md` — 3.733 B (a: 0, b: 0, c: 3.733)

- **(c) [201 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.535 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.997 B] `## Implementation`:** Criterio de arquitectura de rendimiento

#### `.agents/skills/modern-web-guidance/guides/ui-atoms/scroll-position-aware-elements.md` — 3.718 B (a: 0, b: 0, c: 3.718)

- **(c) [34 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [361 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.291 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.032 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/pwa/migrate-web-app-origin.md` — 3.700 B (a: 0, b: 0, c: 3.700)

- **(c) [998 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.151 B] `## Implementation steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [551 B] `## Fallbacks & browser support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/adapt-scrollbar-to-contrast-preferences.md` — 3.699 B (a: 0, b: 0, c: 3.699)

- **(c) [431 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.951 B] `## Enhance Legibility`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.317 B] `## Fallbacks & Browser Support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/individual-transform-properties.md` — 3.693 B (a: 0, b: 0, c: 3.693)

- **(c) [3.693 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/css/dynamic-sibling-styling.md` — 3.689 B (a: 0, b: 0, c: 3.689)

- **(c) [405 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [489 B] `## Dynamic color systems`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [484 B] `## Symmetrical layout and fan effects`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [2.311 B] `## Circular and complex positioning`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/html/prerendering-custom-elements.md` — 3.679 B (a: 0, b: 671, c: 3.008)

- **(c) [525 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [671 B] `## Authoring a declarative shadow root`:** Semántica HTML, `<label>`, `autocomplete` o estados ARIA verificables con Biome/HTML-validate/Vitest en `web/`
- **(c) [1.161 B] `## Hydration timing`:** Diseño de interacción o estética de controles
- **(c) [771 B] `## Avoiding FOUC`:** Diseño de interacción o estética de controles
- **(c) [551 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/typography.md` — 3.678 B (a: 0, b: 0, c: 3.678)

- **(c) [14 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [843 B] `## Overall best practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.298 B] `## Readability`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [598 B] `## Text wrapping`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [925 B] `## Responsive Typography`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/built-in-ai/language-detection.md` — 3.663 B (a: 0, b: 0, c: 3.663)

- **(c) [288 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [381 B] `## Key Use Cases`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [255 B] `## Hardware & System Requirements`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.401 B] `## Implementation Guide`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [441 B] `## Security and Environment`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [897 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/selector-atrule-combinations.md` — 3.650 B (a: 0, b: 0, c: 3.650)

- **(c) [34 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [990 B] `## The problem`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [1.512 B] `## What to do instead`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.114 B] `## Fallbacks`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/autofill-highlight-inputs.md` — 3.628 B (a: 0, b: 0, c: 3.628)

- **(c) [629 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [2.255 B] `## How to implement`:** Diseño de interacción o estética de controles
- **(c) [744 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/visual-effects.md` — 3.599 B (a: 0, b: 0, c: 3.599)

- **(c) [3.599 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/visual-design/complex-shapes.md` — 3.592 B (a: 0, b: 0, c: 3.592)

- **(c) [18 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [497 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [3.077 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/scroll-target-on-load.md` — 3.439 B (a: 0, b: 0, c: 3.439)

- **(c) [422 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [416 B] `## How to Implement`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [279 B] `## Example Code: Vertical Media Feed`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.272 B] `## Strategic Implementation & Best Practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.050 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/interactions-in-complex-layouts.md` — 3.432 B (a: 0, b: 0, c: 3.432)

- **(c) [230 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.129 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.073 B] `## Implementation`:** Criterio de arquitectura de rendimiento

#### `.agents/skills/modern-web-guidance/guides/performance/defer-work-until-scroll-ends.md` — 3.382 B (a: 0, b: 1.194, c: 2.188)

- **(c) [763 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [559 B] `## How to Implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [635 B] `## Example Code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [549 B] `## Strategic Implementation & Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [876 B] `## Fallback Strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/optimize-preload-priority.md` — 3.357 B (a: 0, b: 1.401, c: 1.956)

- **(c) [459 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [858 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [543 B] `## Example code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [995 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [502 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/fluid-scaling.md` — 3.317 B (a: 0, b: 0, c: 3.317)

- **(c) [17 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [564 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.736 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/anchor-positioning-tab-underline.md` — 3.130 B (a: 0, b: 0, c: 3.130)

- **(c) [2.665 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [465 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/size-aware-styling.md` — 2.993 B (a: 0, b: 0, c: 2.993)

- **(c) [22 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [526 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [2.445 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/performance/calculate-total-foreground-time.md` — 2.978 B (a: 0, b: 0, c: 2.978)

- **(c) [376 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.542 B] `## Implementing foreground time calculation`:** Criterio de arquitectura de rendimiento
- **(c) [1.060 B] `## Fallbacks & browser support`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/visually-stable-font-fallbacks.md` — 2.978 B (a: 0, b: 0, c: 2.978)

- **(c) [577 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.737 B] `## Implementation steps`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [664 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/deliver-optimized-decorative-images.md` — 2.918 B (a: 0, b: 0, c: 2.918)

- **(c) [2.918 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/visual-design/visually-stable-mixed-fonts.md` — 2.914 B (a: 0, b: 0, c: 2.914)

- **(c) [2.914 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/visual-design/customize-scrollbar-color-and-thickness.md` — 2.771 B (a: 0, b: 0, c: 2.771)

- **(c) [491 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [769 B] `## Apply `scrollbar-color` and `scrollbar-width``:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.511 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/dynamic-sibling-animations.md` — 2.682 B (a: 0, b: 0, c: 2.682)

- **(c) [349 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [883 B] `## Stagger animations with `sibling-index()``:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.450 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/platform-controls-dismiss-dialog.md` — 2.680 B (a: 0, b: 0, c: 2.680)

- **(c) [1.996 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [684 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/visual-design/soft-edge-content-fade.md` — 2.659 B (a: 0, b: 0, c: 2.659)

- **(c) [26 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [408 B] `## Overview`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño
- **(c) [941 B] `## Implementation`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.284 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/optimize-script-priority.md` — 2.650 B (a: 0, b: 1.194, c: 1.456)

- **(c) [320 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [788 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [406 B] `## Example code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [663 B] `## Best Practices`:** Criterio de arquitectura de rendimiento
- **(c) [473 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/forms/switch.md` — 2.595 B (a: 0, b: 0, c: 2.595)

- **(c) [405 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [484 B] `## Markup`:** Diseño de interacción o estética de controles
- **(c) [463 B] `## Styling`:** Diseño de interacción o estética de controles
- **(c) [1.243 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/performance/resolution-optimized-pseudo-elements.md` — 2.378 B (a: 0, b: 0, c: 2.378)

- **(c) [2.378 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/ui-behaviors/persistent-top-layer-ui.md` — 2.345 B (a: 0, b: 0, c: 2.345)

- **(c) [2.345 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/performance/schedule-tasks-by-priority.md` — 2.315 B (a: 0, b: 0, c: 2.315)

- **(c) [2.315 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/performance/break-up-long-tasks.md` — 2.287 B (a: 0, b: 0, c: 2.287)

- **(c) [2.287 B] `(intro / frontmatter)`:** Introducción, problema o contexto general

#### `.agents/skills/modern-web-guidance/guides/accessibility/accessible-generated-content.md` — 2.215 B (a: 0, b: 0, c: 2.215)

- **(c) [1.188 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [1.027 B] `## Fallback strategies`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

#### `.agents/skills/modern-web-guidance/guides/css/responsive-design.md` — 1.885 B (a: 0, b: 0, c: 1.885)

- **(c) [21 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(c) [780 B] `## Overall best practices`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)
- **(c) [1.084 B] `## Responsive typography`:** Patrón de UI/CSS/JS o guía de plataforma web (criterio de diseño e implementación)

#### `.agents/skills/modern-web-guidance/guides/performance/deprioritize-background-fetches.md` — 1.870 B (a: 0, b: 613, c: 1.257)

- **(c) [315 B] `(intro / frontmatter)`:** Introducción, problema o contexto general
- **(b) [271 B] `## How to implement`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(b) [342 B] `## Example code`:** Atributos de prioridad, lazy-loading o presupuestos CWV verificables con lint/tests DOM o Lighthouse CI en `web/`
- **(c) [473 B] `## Best practices`:** Criterio de arquitectura de rendimiento
- **(c) [469 B] `## Fallback strategy`:** Criterio de soporte de navegadores, fallbacks o trade-offs de diseño

## Tareas candidatas de evaluación

Selección de 5 issues reales del repositorio (`ivancapurro/riometrics`) pequeños, quirúrgicos y con verificación objetiva por tests:

1. **#118 — `Aceptar abreviaturas de mes en inglés en el parser de fechas de Prefectura (ej. DEC)`** (`CLOSED`)
   - **Por qué tiene tests objetivos:** `server/src/parse-prefectura.test.ts` valida el parseo exacto de abreviaturas `ENE`..`DIC` y `JAN`/`APR`/`AUG`/`DEC`, el offset `-03:00` y el rechazo con `PrefecturaParseError` para minúsculas o fechas inválidas.
   - **Archivos que tocaría una evaluación:** `server/src/constants.ts`, `server/src/parse-prefectura.ts`, `server/src/parse-prefectura.test.ts`.

2. **#95 — `Copy: la tarjeta de estado dice 'Umbrales' donde son fuentes (Prefectura e INA)`** (`CLOSED`)
   - **Por qué tiene tests objetivos:** Aserciones exactas sobre texto visible (`Fuentes: Prefectura e INA (Inst. Nacional del Agua)`) en `web/src/lib/height-band.test.ts`, `web/src/components/river-status-page.test.tsx` y `web/src/lib/user-facing-text.test.ts`.
   - **Archivos que tocaría una evaluación:** `web/src/lib/height-band.ts`, `web/src/lib/height-band.test.ts`, `web/src/components/river-status-page.test.tsx`, `web/src/lib/user-facing-text.test.ts`.

3. **#103 — `Alertas Telegram: dos corridas simultáneas mandan la misma alerta dos veces (sin lock entre corridas)`** (`CLOSED`)
   - **Por qué tiene tests objetivos:** Tests deterministas de concurrencia y conflictos de ETag (`ifMatch` / `allowOverwrite: false`) en `server/src/telegram/blob-state-store.test.ts`, `server/src/telegram/blob-state-store.wire.test.ts`, `server/src/telegram/run-telegram-alerts.test.ts` y `server/src/telegram/cron-handler.test.ts`.
   - **Archivos que tocaría una evaluación:** `server/src/telegram/blob-state-store.ts`, `server/src/telegram/run-telegram-alerts.ts`, `server/src/telegram/errors.ts`, `server/src/telegram/types.ts` y sus tests.

4. **#128 — `fix(web): highlight bidireccional estación↔mapa INA y fix layout tarjeta Goya`** (`CLOSED`)
   - **Por qué tiene tests objetivos:** `web/src/components/river-stations-map.test.tsx` verifica el estado seleccionado/hover bidireccional entre lista y mapa y el renderizado del layout de tarjetas.
   - **Archivos que tocaría una evaluación:** `web/src/components/river-stations-map.tsx`, `web/src/components/stations-map-canvas.ts`, `web/src/app/globals.css`, `web/src/components/river-stations-map.test.tsx`.

5. **#84 — `Post-MVP: on a past day the mobile nav still says «Hoy contra otros años»`** (`OPEN`)
   - **Por qué tiene tests objetivos:** El label de navegación móvil y el título `h2` comparten la regla de día pasado (`El DD/MM contra otros años` vs `Hoy contra otros años`), verificable con React Testing Library sobre `MobileNav` y `year-comparison-copy.ts` al cambiar día o ciudad.
   - **Archivos que tocaría una evaluación:** `web/src/components/mobile-nav.tsx`, `web/src/lib/year-comparison-copy.ts`, `web/src/components/river-comparison.test.tsx` (y/o nuevo test de `mobile-nav`).

## Fase 2: poda

- **Base:** rama `chore/context-audit-inventory` con `origin/main` mergeado (merge, sin rebase).
- **Medición total** (mismo método del inventario: `AGENTS.md`, `CLAUDE.md`, `.cursor`, `.agents`, `docs/*.md` sin `docs/context-audit`, `specs`): antes **302 archivos, 2.152.249 B** (sin cambios respecto a Fase 1); después **90 archivos, 145.367 B** (**-93,2 %**).
- **Contexto cargado por defecto** (`AGENTS.md` + `CLAUDE.md` + skills + reglas): antes **215 archivos, 2.012.971 B**; después **2 archivos, 1.993 B** (`AGENTS.md` 1.982 B, `CLAUDE.md` 11 B).

### Quitado

- `.agents/skills/modern-web-guidance` (210 archivos, 1.981.989 B).
- `.cursor/skills/frontend-design` (2 archivos, 19.564 B), symlink `.opencode/skills/frontend-design` y `skills-lock.json` (solo bloqueaba `modern-web-guidance`).
- **Referencias:** solo estaban en `AGENTS.md` y `skills-lock.json`; `specs/008-comparacion-y-dia/spec.md` menciona la skill como texto histórico y no se tocó.
- `docs/` y `specs/` no se borraron, no se movieron y no se editaron.

### Reglas pasadas a checks

| Regla | Check | Dónde |
|---|---|---|
| Floating promises | `nursery/noFloatingPromises` (dominio `types` habilitado) | Biome (`web/biome.json`, `server/biome.json`) |
| Sin `.then()` mezclado con `async`/`await` | Plugin GritQL | `.biome/no-then-chain.grit` |
| `any` sin justificar | `suspicious/noExplicitAny` | Biome (`web/biome.json`, `server/biome.json`) |
| Código muerto (variables e imports sin uso) | `correctness/noUnusedVariables` y `noUnusedImports` | Biome (`web/biome.json`, `server/biome.json`) |
| Secretos / `.env` | Job `gitleaks` + `.gitignore` con `.env*` | `.github/workflows/ci.yml`, `.gitignore` |
| Política de meses de Prefectura (mayúsculas; rechazo de `dec`/`jan`/`Dec`) | 2 tests nuevos (ver #118 / `289490b`) | `server/src/parse-prefectura.test.ts` |
| Ítems 1, 7 y 9 del checklist de PR | Los mismos checks + `tsc --noEmit` | `web/` y `server/` |

Las reglas (b) de `docs/` y `specs/` ya tienen sus tests citados arriba en el inventario y esos archivos no se tocaron.

### No automatizable aún (queda en `AGENTS.md`)

- `return await` dentro de `try`/`catch` (Biome 2.6.6 no tiene regla) y comentario de motivo en `void promise` (la regla acepta cualquier `void`).

### Reglas (c) que quedan en `AGENTS.md` y por qué

Por requerir juicio humano o proceso fuera del código:

- Calidad de código (Clean Code/SOLID, nombres, errores, tests AAA).
- Async que Biome no ve (`return await` en `try`/`catch`, motivo en `void promise`).
- Alcance (sin cambio de comportamiento sin OK de Ivan; suite verde con el mismo conteo).
- Revisión y release (Tech Lead, Architect, CI, OK de Ivan atado al SHA, deploy manual).
- Flujo (issues `Ready` del Project #3, un issue por PR, `Closes #N`, un worktree por issue).
- Costo `$0` y cuenta `ivancapurro`.
- Una sola línea indica dónde están `specs/` y `docs/` y que no se cargan por defecto.

### Reglas retiradas sin check que las reemplace

- Sección `Context and tokens`, rutina de inicio de sesión, rutina de seguimiento de cambios, flujo spec-driven, referencia a `frontend-design`, ítems 2–6, 8 y 10 del checklist (resumidos en una línea de calidad y alcance) y la regla «no asumas qué herramienta o modelo corre una tarea» (abierta para decisión de Ivan).

### Verificación post-poda

- **Tests:** `server` 222 -> 224 (+2 de política de meses); `web` 1031 pasan + 1 fallo conocido (`select-production-commit`, falta `jq`), sin cambios.
- **Lint, typecheck y build:** en verde.
