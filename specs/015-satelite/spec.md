# 015 Imagen satelital

Estado: la tarjeta está en main (PRs #51, #54 y #57, sin issue). El issue #87 está cerrado sin un cambio nuevo.

## Por qué

Comparar el río visto desde el satélite con una referencia, en Paso de la Patria. `docs/architecture.md` nombra NASA Worldview como fuente de las imágenes.

## Lo que dicen los títulos de los PRs

- #51: antes y después del río desde el satélite (NASA Worldview).
- #54: la tarjeta más clara, y El Niño más arriba con link a NOAA (el link de NOAA es de la spec 014).
- #57: la última imagen contra el nivel normal del mes.

No se copia acá el body completo de esos PRs. El comportamiento de fallo que el issue #87 encontró ya en main: `onError` oculta la imagen que falla y, si fallan los lados, se muestra `SATELLITE_ALL_ERROR_TEXT`, con tests en `satellite-card.test.tsx`.

## #87

Pedía definir el fallback `onError`. El propio issue dice que en main eso ya existe y pregunta si Ivan quería otra cosa (reintento, otro texto, link a Worldview) o si se podía cerrar.

## Criterios vigentes

No hay criterios nuevos. El cierre de #87 deja el comportamiento que ya estaba en main.

## Preguntas abiertas

Ivan cerró #87 sin escribir si el `onError` actual alcanza o si quería otro fallback. Si se reabre, esa pregunta sigue en pie. No hay issue de origen para la tarjeta ni una fecha de OK de Ivan en los tres PRs.
