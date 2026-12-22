# 014 El Niño / La Niña

Estado: en main. No hay issue. Fuentes: PR #50 (merge 2026-11-04) y el README.

## Por qué

Explicar en palabras simples qué pasa en el Pacífico y qué suele pasar con el Paraná, sin presentar eso como la altura de hoy.

## Alcance vigente

La tarjeta se arma en el servidor, no en el navegador. `loadEnsoCard` lee el aviso de NOAA y el RONI. El HTML ya trae la tarjeta. En `/` se actualiza con cada deploy (también con el redeploy diario, que no es parte de esta spec). En `/ciudad/{slug}` (spec 018) se vuelve a leer NOAA cada vez que la página se regenera, como mucho cada 30 minutos.

Si el aviso falla, no hay tarjeta y la página sigue. Si solo falla el RONI, la tarjeta sale sin la palabra de la fuerza. Si faltan el porcentaje o la fecha de la próxima discusión, sale sin esa línea.

El README: dice si El Niño o La Niña están activos, si es fuerte, moderado o débil, la probabilidad de que sigan y hasta cuándo, y las fechas del dato y de la próxima actualización. No es un pronóstico del río. «Fuentes y siglas» incluye a NOAA solo cuando la tarjeta está.

NOAA no entra en `connect-src`. El navegador no le pide nada a NOAA. Los tests no llaman a NOAA.

## Fuera de alcance

Pronosticar la altura a partir de El Niño. Mostrar la tarjeta si NOAA no responde.

## Preguntas abiertas

No hay issue ni una fecha de OK de Ivan en el PR #50. El body describe el copy de un aviso concreto del 8/10; eso es un ejemplo de ese día, no una regla permanente. El texto vigente es el que arma el build con el aviso del momento.
