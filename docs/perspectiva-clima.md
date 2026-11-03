# Perspectiva del clima: actualización mensual a mano

El bloque "Perspectiva del clima" de la página es texto estático. No hay fetch
ni cambio de CSP. Los datos viven en `web/src/lib/constants.ts`, en
`CLIMATE_OUTLOOK_ITEMS` y `CLIMATE_OUTLOOK_UPDATED_ON`.

Cada mes, o cuando salga un boletín nuevo:

1. Abrí la fuente oficial y leé el documento vigente:
   - INA-SMN: https://www.argentina.gob.ar/ina/el-nino-situacion-hidrometeorologica-en-argentina
   - NOAA CPC (aviso de El Niño): https://www.cpc.ncep.noaa.gov/products/analysis_monitoring/enso_advisory/ensodisc.shtml
2. Verificá las URLs con `curl -sIL -o /dev/null -w "%{http_code}\n" <url>`. Tienen que dar 200.
3. Reemplazá `summary`, `issuedOn` (AAAA-MM-DD) y, si cambió, `url` de cada ítem.
   Escribí solo lo que dice el documento. Sin números que no estén en la fuente.
4. Poné la fecha de hoy en `CLIMATE_OUTLOOK_UPDATED_ON`.
5. Corré `npm test` en `web/`. Los tests fallan si falta una URL https o si aparece "·" o "→".

Pendiente conocido: el "Boletín de Perspectivas Hidroclimáticas INA-SMN del 16/10/2026"
todavía no tiene un enlace directo verificado. El enlace actual lleva a la página
oficial del INA, donde se publican los boletines. Cuando se confirme el PDF exacto,
cambiar `url` por ese documento.

El texto no es un pronóstico de altura. No lo uses para el estado del río.
