# 010 Lluvia prevista

Estado: en main. Issue #30 cerrado. PR #62.

## Por qué

Ver la lluvia de los próximos 7 días como contexto, sin convertirla en altura del río (story 7).

## Alcance vigente (PR #62 y README)

Un solo punto: Paso de la Patria, Corrientes (latitud -27.3172, longitud -58.5725). El navegador pide `https://api.open-meteo.com/v1/forecast` con `daily=precipitation_sum`, `forecast_days=7` y `timezone=America/Argentina/Buenos_Aires`. No hay key. No pasa por una función de Vercel.

Si falla: `Sin pronóstico de lluvia`. Un día en 0 se ve `0 mm`. Un `null` se ve `sin dato`. No dice que el río va a subir.

Atribución visible: datos de Open-Meteo, licencia CC BY 4.0, con link a la fuente y a la licencia.

La CSP suma solo `https://api.open-meteo.com` en `connect-src`.

## Lo que pedía el issue y no quedó así

P-7.1 en el issue: PO recomendaba Paso de la Patria y Puerto Iguazú. El error propuesto era «No se pudo leer la lluvia prevista.» más Reintentar. El PR entrega un solo punto y el texto `Sin pronóstico de lluvia`.

## Criterios de aceptación vigentes

1. 7 días con fecha DD/MM y mm, para Paso de la Patria.
2. 0 mm se muestra, no queda vacío.
3. Si Open-Meteo no responde, el texto de error de arriba y el resto de la página sigue.
4. La atribución CC BY 4.0 está en la misma sección.
5. Ningún texto convierte la lluvia en altura.
6. En 320 px se lee sin scroll horizontal.

## Fuera de alcance

Lluvia observada, el ensemble, el SMN, y cualquier cuenta en milímetros que se sume al río.

## Preguntas abiertas

- El PR #62 afirma que Ivan aprobó P-7.1 el 9/11 (solo Paso de la Patria). El issue #30 no tiene ese comentario pegado. La fuente de la fecha es el body del PR, no un comentario del issue.
- No hay una línea de Ivan que elija el copy `Sin pronóstico de lluvia` en lugar del propuesto en el issue. El PR lo da como el texto que se muestra.
