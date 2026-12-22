# 015 Imagen satelital

Estado: en main. La tarjeta nació con NASA Worldview (PRs #51, #54 y #57, sin issue). Desde el 16/12/2026 usa Sentinel-2 (PR #158, sin issue) y desde el 21/12/2026 explica cómo se elige la última imagen (#163, PR #164). El issue #87 está cerrado sin un cambio propio.

## Por qué

Comparar el río visto desde el satélite con un nivel normal para la época. El cambio de fuente fue porque MODIS Terra se cortó el 01/12/2026 y la última imagen de Worldview salía negra desde el 02/12 (body del PR #158).

## Alcance vigente

La tarjeta «El río desde el satélite» está en seis ciudades del Paraná: Paso de la Patria, Corrientes, Barranqueras, Santa Fe, Paraná y Rosario. Las tres primeras comparten el mismo recorte. Las otras siete ciudades no la muestran.

Son dos imágenes en color real de Copernicus Sentinel-2, una al lado de la otra; en un teléfono angosto, una debajo de la otra:

- **Nivel normal:** una pasada del mismo mes, entre 2015 y 2025, con una altura a 15 cm o menos de la mediana de ese mes. Si ninguna despejada cumple, la que más se acerca.
- **Última imagen:** la pasada despejada más reciente de los últimos 90 días que tenga altura del INA ese día.

Cada una muestra su fecha y la altura del INA de ese día. Al pie están la mediana del mes y la serie del INA. El crédito «Copernicus Sentinel-2» va en «Fuentes y siglas».

Un recorte no sirve si más del 5 % no tiene datos o si más del 5 % son nubes, sombras de nubes o cirros. Por eso la última imagen puede tener varios días.

Junto al título, un botón `i` abre la explicación de cómo se elige la última imagen.

Las imágenes se arman en el prebuild (`web/scripts/satellite-assets.mjs`) con datos abiertos, sin costo y sin key: la búsqueda es de Earth Search y los archivos, de AWS Open Data. Se renuevan con cada deploy, también con el redeploy diario. El navegador no le pide nada a esos servicios.

## Criterios de aceptación

1. Solo se comparan imágenes con fecha y altura del INA de ese día.
2. Si falla la búsqueda o una imagen, el build termina igual y ese lado dice «No hay imagen».
3. Si una imagen no carga en el navegador, ese lado dice «No hay imagen» y el otro se sigue viendo. Si fallan los dos, el texto sale una sola vez.
4. Cada imagen pesa 250 KB o menos.
5. El botón `i` se puede usar con teclado, con mouse y con el dedo, y no agrega atributos `style` (la CSP no cambia).

## #87

Pedía definir el fallback `onError`. El propio issue dice que en main eso ya existía y pregunta si Ivan quería otra cosa (reintento, otro texto, link a Worldview) o si se podía cerrar. Ivan lo cerró.

## Preguntas abiertas

- Ivan cerró #87 sin escribir si el `onError` actual alcanza o si quería otro fallback. Si se reabre, esa pregunta sigue en pie.
- No hay issue de origen para la tarjeta ni una fecha de OK de Ivan en los PRs #51, #54 y #57.
