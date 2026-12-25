# 013 Ciudades del Litoral

Estado: en main. No hay issue. La fuente es el PR #41 (merge 2026-11-04) y el README.

## Por qué

La página no es solo Paso de la Patria. El catálogo `CITIES` define las ciudades que se pueden elegir.

## Alcance, según el PR #41 y el README

Selector nativo arriba, un grupo por río. En `/`, la ciudad va en `?ciudad=<slug>` y se recuerda en `localStorage` (`riometrics.ciudad`). Desde la spec 018, abrir `/?ciudad=<slug>` redirige a `/ciudad/<slug>`, y elegir otra ciudad ahí adentro lleva a su página. Un slug que no está en el catálogo se ignora. El defecto es Paso de la Patria.

Cada ciudad tiene nombre, río, provincia, serie del INA y, si existen, niveles. Sin niveles se muestra solo la altura, sin estado. El estado, cuando hay niveles, es texto más color.

Títulos: marca «Riometrics», `h1` «Altura del río en <Ciudad>», subtítulo con río y provincia. El `<title>` de `/` es «Altura de los ríos hoy: Paraná, Paraguay y Uruguay | Riometrics»; si ahí se elige otra ciudad, pasa a «Altura del río en <Ciudad> | Riometrics». El de `/ciudad/<slug>` está en la spec 018.

Al cambiar de ciudad se descarta una respuesta tardía de la ciudad anterior (PR #52).

El README nombra 13 ciudades en el sentido del catálogo. El issue #106 lista los slugs: `paso-de-la-patria`, `corrientes`, `barranqueras`, `goya`, `parana`, `santa-fe`, `rosario`, `formosa`, `santo-tome`, `paso-de-los-libres`, `concordia`, `concepcion-del-uruguay`, `gualeguaychu`.

## Criterios que el PR #41 deja escritos

- Ciudad solo por lista cerrada: `?ciudad=` y `localStorage` se comparan contra `CITIES`.
- Una ciudad sin niveles no inventa estado.
- El selector y los botones de período ocupan el ancho en el celular, con 44 px táctiles. Desde 1024 px, altura y gráfico en dos columnas.
- Foco visible y `prefers-reduced-motion`.
- La página pide respetar el tamaño de texto del celular (`<meta name="text-scale" content="scale">`, desde el 21/12/2026). Lo usan Chrome y Edge desde la versión 146; los demás navegadores lo ignoran. Con el texto al doble, a 360 px nada queda cortado ni sale de la pantalla, salvo el nombre largo en el selector de ciudad.

## Fuera de alcance

Las páginas `/ciudad/{slug}` indexables son la spec 018, y están en main.

## Preguntas abiertas

No hay issue ni un comentario de Ivan con fecha que apruebe la lista de ciudades. El PR está mergeado y el README la describe. Si la lista cambia, hace falta una decisión nueva en este archivo.
