# ADR-0001: Historial de lecturas de Prefectura Naval

- **Estado:** Aprobado (Ivan, 2026-11-29 00:21 ART; diseño de Architect acordado con Tech Lead el 2026-11-28)
- **Issue:** [#112](https://github.com/ivancapurro/riometrics/issues/112)
- **Spec:** [`specs/011-prefectura/spec.md`](../../specs/011-prefectura/spec.md) y [`specs/011-prefectura/decisiones.md`](../../specs/011-prefectura/decisiones.md)
- **Alcance:** Solo diseño y contrato técnico. No reemplaza el gráfico diario del INA.

## Contexto

La página pública de Prefectura Naval Argentina (`contenidosweb.prefecturanaval.gob.ar/alturas/`) publica únicamente la última lectura y la lectura anterior de cada puerto, sin historial. Además bloquea conexiones desde fuera de Sudamérica, por lo que GitHub Actions no llega de forma directa.

`riometrics-server` ya corre en Vercel Hobby en la región `gru1` (San Pablo) y lee Prefectura en `/api/prefectura` y `/api/prefectura/stations` (13 estaciones en `PREFECTURA_STATION_ALLOWLIST`). Hoy Riometrics no usa base de datos en producción. El objetivo de #112 es guardar cada lectura nueva de Prefectura para las ciudades del catálogo y mostrar ese historial cada pocas horas con tope estricto de costo **$0**.

## Opciones consideradas

### Almacenamiento

1. **Neon Free (Postgres) — elegida.** Una sola tabla con clave primaria compuesta. Resuelve la deduplicación de forma atómica con `ON CONFLICT DO NOTHING` y soporta consultas por estación y rango de fechas. Volumen estimado: 13 estaciones con pocas lecturas diarias dan menos de 30.000 filas por año (unos pocos MB frente a 0,5 GB del plan Free).
2. **Vercel Blob (JSON) — descartada.** Guardar la serie en un objeto JSON obliga a leer, modificar y reescribir el archivo en cada corrida: dos corridas solapadas pisan datos (aun con ETag obliga a reintentos) y no ofrece una restricción única nativa para deduplicar lecturas.

### Disparador de ingesta desde Sudamérica

1. **Vercel Schedules (beta) en `riometrics-server` (`gru1`), cada 2 h — elegida.** En Vercel Hobby, los Cron Jobs legacy están limitados a una corrida por día, pero **Vercel Schedules** permite en Hobby hasta una corrida cada 15 minutos, con ventana de jitter fija de 15 minutos, hasta 100 schedules estáticos por deploy y 5.000 corridas por mes por team. Cada 2 h son ~360 corridas/mes. El schedule apunta a una función privada con trigger `schedule/v1beta` (sin URL pública, invocable solo por el scheduler de Vercel), ejecutando en `gru1`. Si se supera el tope mensual, Vercel saltea corridas en lugar de cobrar.
2. **Plan B — 12 Cron Jobs legacy diarios en `server/vercel.json`.** Si Vercel Schedules cambia de límites o de plan al salir de beta, se pasa a 12 crons diarios en horas pares (`0 0 * * *`, `0 2 * * *`, ..., `0 22 * * *`), permitidos en Hobby (hasta 100 crons por proyecto, cada uno diario, con precisión de ±59 min), apuntando a un endpoint protegido con `Authorization: Bearer` y `CRON_SECRET` comparado en tiempo constante. No requiere rediseñar la tabla ni el parser.
3. **GitHub Actions `schedule` llamando a un endpoint en `gru1` — descartada.** Exige exponer un endpoint público de escritura en `riometrics-server`, guardar un secreto adicional en GitHub y convivir con los atrasos habituales del scheduler de GitHub Actions.

## Decisión

### 1. Almacenamiento y retención

- Base **Neon Free** (Postgres) sin medio de pago cargado.
- Retención de **12 meses**, podada al final de cada corrida exitosa de ingesta (`DELETE FROM prefectura_readings WHERE observed_at < now() - interval '12 months'`).
- La UI consulta los últimos **7 o 30 días** (ventana por defecto y selector de rango a cerrar en la implementación junto con PO/Ivan).

### 2. Esquema de la tabla

Una sola tabla `prefectura_readings` en el esquema `public`:

```sql
CREATE TABLE prefectura_readings (
  station_slug        TEXT        NOT NULL,
  prefectura_id       TEXT        NOT NULL,
  observed_at         TIMESTAMPTZ NOT NULL,
  height_m            NUMERIC(5,2) NOT NULL CHECK (height_m >= -2 AND height_m <= 15),
  variation_m         NUMERIC(5,2) NULL,
  trend               TEXT        NULL CHECK (trend IN ('CRECE', 'BAJA', 'ESTACIONARIO')),
  alert_level_m       NUMERIC(5,2) NULL,
  evacuation_level_m  NUMERIC(5,2) NULL,
  ingested_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (station_slug, observed_at)
);

CREATE INDEX prefectura_readings_observed_at_idx
  ON prefectura_readings (observed_at);
```

Notas del esquema:

- `station_slug` coincide con las claves de `PREFECTURA_STATION_ALLOWLIST` en `server/src/constants.ts` (por ejemplo, `paso-de-la-patria`, `corrientes`).
- `prefectura_id` guarda el identificador numérico de Prefectura como texto (por ejemplo, `120`), alineado con `PrefecturaStationSpec.prefecturaId`.
- `observed_at` almacena la hora de lectura publicada por Prefectura, interpretada en `America/Argentina/Buenos_Aires` (`-03:00`) y persistida como `TIMESTAMPTZ`.
- La clave primaria `(station_slug, observed_at)` garantiza unicidad y cubre directamente las consultas `WHERE station_slug = $1 AND observed_at >= $2 ORDER BY observed_at ASC`.
- `prefectura_readings_observed_at_idx` acelera la poda periódica por retención de 12 meses.
- `variation_m`, `trend`, `alert_level_m` y `evacuation_level_m` son opcionales (`NULL` cuando la fuente no los informa o cuando la fila proviene de la lectura anterior).

### 3. Roles de Postgres y variables de entorno

Principio de mínimo privilegio: dos roles dedicados en Neon (además del rol admin/owner, que solo se usa manualmente para crear la tabla o migrar):

| Rol Postgres | Permisos sobre `prefectura_readings` | Uso |
|---|---|---|
| `prefectura_ingest` | `SELECT`, `INSERT`, `DELETE` (sin DDL ni `TRUNCATE`) | Función privada de ingesta y poda de retención |
| `prefectura_reader` | `SELECT` | Endpoint público de lectura `GET /api/prefectura/history` |

Variables de entorno exactas en **Vercel → proyecto `riometrics-server` → Settings → Environment Variables**, configuradas **únicamente en Production** (nunca en Preview, nunca en el proyecto `web/` ni en el repositorio):

1. `PREFECTURA_DB_WRITE_URL` — connection string pooled de Neon para el rol `prefectura_ingest`.
2. `PREFECTURA_DB_READ_URL` — connection string pooled de Neon para el rol `prefectura_reader`.

Las carga Ivan manualmente desde el dashboard de Vercel. Ninguna connection string pasa por el chat, por conectores ni por archivos del repo. Para desarrollo local o pruebas se usa un branch aparte de Neon o mocks en memoria.

### 4. Ingesta, deduplicación y validación fail-closed

- **Disparador:** schedule estático cada 2 h en `server/vercel.json` (`0 */2 * * *`, `timezone: "America/Argentina/Buenos_Aires"`, `jitter: 15`) apuntando a una función privada con `experimentalTriggers: [{ "type": "schedule/v1beta" }]` en `gru1`.
- **Fetch seguro:** URL fija `PREFECTURA_URL` (sin SSRF), timeout `PREFECTURA_TIMEOUT_MS` (8 s) con `AbortSignal`, tope de cuerpo `PREFECTURA_MAX_BYTES` (2 MiB) y tope de filas `PREFECTURA_STATIONS_MAX_ROWS` (500).
- **Validación antes de escribir (fail-closed):**
  - Solo entran estaciones presentes en `PREFECTURA_STATION_ALLOWLIST`.
  - Se descartan lecturas `S/E`, valores no numéricos y alturas fuera de `[HEIGHT_MIN_METERS, STORED_HEIGHT_MAX_METERS]` (`[-2, 15]` m).
    - *Actualización (2026-12-29, PR #192):* la lectura en vivo acepta hasta 20 m (`HEIGHT_MAX_METERS`), pero la ingesta sigue en 15 m porque lo exige el `CHECK` de `height_m`: una fila más alta haría fallar la transacción entera. Para guardar más hay que migrar la tabla primero.
  - Se descartan timestamps inválidos o en el futuro (con tolerancia acotada de reloj de hasta 15 minutos).
  - Si el HTML no se reconoce o no se obtiene ninguna estación válida de la allowlist, la corrida **falla cerrada**: devuelve `5xx`, no escribe nada en Neon y loguea solo el motivo técnico (nunca el HTML completo ni connection strings).
- **Deduplicación idempotente:** todas las lecturas válidas de la corrida se insertan en una única transacción con `INSERT INTO prefectura_readings (...) VALUES (...) ON CONFLICT (station_slug, observed_at) DO NOTHING`.
- **Recuperación con lectura anterior:** cuando la fila de Prefectura trae una lectura anterior válida (altura y fecha/hora válidas), se inserta con la misma clave `(station_slug, observed_at)` y `ON CONFLICT DO NOTHING`, permitiendo recuperar un punto si se perdió una corrida previa.
  - *Actualización (2026-12-21):* el conflicto pasa a `DO UPDATE` con `COALESCE` sobre `variation_m`, `trend`, `alert_level_m` y `evacuation_level_m`, para que una lectura guardada como «anterior» (sin niveles) se complete cuando llega como actual. `height_m` y `observed_at` no cambian. Requiere `GRANT UPDATE` en esas cuatro columnas (`server/db/roles/0002_prefectura_ingest_fill_levels.sql`). La misma corrida no puede traer dos filas con la misma clave; `parsePrefecturaIngestHtml` ya las deduplica.

### 5. Endpoint de lectura y visualización junto al INA

- **Endpoint:** `GET /api/prefectura/history?station=<slug>&days=<7|30>` en `riometrics-server`.
  - `station` se valida contra `PREFECTURA_STATION_ALLOWLIST` (400 si falta o no está permitida).
  - `days` se valida contra una lista cerrada (`7`, `30`; defecto `7` o `30` según se cierre la ventana en UI).
  - Queries 100 % parametrizadas usando `PREFECTURA_DB_READ_URL`.
  - Respuesta con `Cache-Control: public, s-maxage=600, stale-while-revalidate=600` y CORS acotado a `ALLOWED_ORIGINS`.
    - *Actualización (2026-12-21):* pasa a `Access-Control-Allow-Origin: *` sin `Vary: Origin`, porque el CDN de Vercel usa `Vary` en la clave de caché y un `Origin` arbitrario saltaba la caché hasta Neon.
  - Solo acepta `GET` (405 para otros métodos).
- **Visualización en `web/`:**
  - Gráfico aparte debajo del gráfico diario del INA; **nunca** comparte eje ni serie con el INA.
    - *Actualización (2026-12-21):* por decisión de Ivan ([`specs/004-grafico-historial/decisiones.md`](../../specs/004-grafico-historial/decisiones.md)), el gráfico puntual de Prefectura sigue siendo independiente, pero el gráfico «Altura y tendencia» incorpora únicamente la última lectura de Prefectura cuando es más reciente que la última del INA (regla `selectPrimarySource` / `readingAnchor`), atribuyéndola en la línea de fuente si queda dentro del período graficado.
  - Título explícito con fuente: «Prefectura Naval, lecturas puntuales».
  - Puntos con la hora real de cada lectura en ART, sin interpolar ni suavizar; los huecos quedan visibles.
  - Aviso de dato viejo si la última lectura supera las 34 h (mismo umbral vigente en `specs/011-prefectura/spec.md`).
  - Color distinto al del INA y sin calcular diferencias entre ambas fuentes.
  - Las líneas de alerta y evacuación de Prefectura se dibujan únicamente en este gráfico.
  - **Degradación limpia:** si Neon, el endpoint o la ingesta fallan, este bloque muestra «sin historial» y el resto de la página sigue funcionando con el INA.

## Riesgos de seguridad y costo (tope $0)

- **Tope de costo en Neon:** la cuenta queda en plan Free sin tarjeta cargada; si agota cómputo o almacenamiento, se suspende hasta el ciclo siguiente y nunca cobra. El principal riesgo de consumo de cómputo es mantener la base despierta por tráfico web; se mitiga con caché CDN de 10 minutos (`s-maxage=600`) por estación más `scale-to-zero` de Neon.
- **Tope de costo en Vercel Hobby:** los límites de Schedules y funciones cortan o saltean ejecuciones al llegar al tope mensual; Hobby no factura excesos.
- **Superficie de ataque:** no hay datos personales. La función de ingesta es privada (`schedule/v1beta`), sin endpoint público de escritura. El `GET` público usa rol de solo lectura, allowlist estricta, queries parametrizadas, respuestas acotadas y caché CDN.
- **Entrada de terceros no confiable:** el HTML de Prefectura se trata como untrusted input con límites de bytes, timeout, parser estricto y fail-closed.

## Consecuencias y riesgos aceptados

- **Se suma una base de datos** a un proyecto que hoy no tiene en producción (`docs/architecture.md` deberá actualizarse cuando se implemente #112).
- **Vercel Schedules está en beta:** sus límites o disponibilidad en Hobby pueden cambiar; el Plan B (12 crons legacy diarios con `CRON_SECRET`) mitiga este riesgo sin rediseñar el esquema ni la UI.
- **Dependencia del formato HTML de Prefectura:** un cambio de marcado en Prefectura pausa la ingesta (fail-closed en 5xx) hasta actualizar el parser, sin corromper datos ni romper el INA.
