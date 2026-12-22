# 021 Servidor MCP: decisiones

## Se hace (Ivan, 21/12/2026 22:44 ART)

Textual, en el chat, sobre conectar riometrics a ChatGPT y a Claude: «me gusta lo de chatgpt y claude». Enseguida, sobre hacer WebMCP y también el servidor MCP: «hagamos ambos».

Reemplaza a la spec 018 solo en el servidor MCP, que ahí figuraba como no aprobado. Ivan no nombró una app de ChatGPT ni un Custom GPT: siguen sin aprobar.

## Cómo quedó, a revisar en el PR #172

Ivan no eligió estos puntos: los propone el PR.

1. **Vive en `web/`, no en `server/`.** La regla de la altura actual, `CITIES` y los puertos están en `web/src/lib`. En `server/` habría que copiarlos, y dos copias pueden dar alturas distintas. A cambio, `web/` deja de no tener rutas de servidor: `text-only.test.ts` ahora permite esta y ninguna otra.
2. **Mismas consultas que WebMCP.** Se importan de `river-queries.ts`.
3. **SDK oficial de MCP** (`@modelcontextprotocol/server` 2.5.0) como dependencia nueva. Atiende la revisión 2026-07-28, que no tiene sesión, y las de 2025, que empiezan con `initialize`. Suma `@modelcontextprotocol/core`, `@opentelemetry/api` y `zod`. Se eligió la 2.5.0 (08/12/2026) y no la 2.6.0 (17/12/2026) por el cooldown de 7 días del repo.
4. **Memoria de 5 minutos en la instancia**, y no la caché de datos de Next: esa sirve la respuesta vieja mientras renueva, y después de unas horas sin preguntas la primera sería una altura de hace horas.
5. **Cualquier `Origin` web es válido.** MCP pide rechazar los inválidos para proteger servidores en redes privadas. Este es público, no tiene sesión y no cambia nada. No manda permisos de CORS.
6. **Sin registro de usuarios.** Los datos son públicos.

## Tarjeta en el chat (Ivan, 22/12/2026 00:01 ART)

Textual: «¿Y cómo hago que aparezca, por ejemplo, si vos buscas los resultados del río, que los devuelva en el LLM, el componente UI?». Se le propuso una sola tarjeta para empezar, con la altura grande, su nivel de alerta, si sube o baja y el gráfico de los últimos días, con el diseño de la página, y el texto donde no se puedan mostrar tarjetas. Contestó «si armalo». Quiere ver cómo queda antes de publicarla.

Ivan no eligió estos puntos: los propone el PR #176.

1. **Va en `consultar_altura_actual` y en ninguna otra.** Es la consulta de «cómo está el río».
2. **Se arma con dos respuestas que ya existen:** la de la altura y la del historial de 30 días. No hay una regla nueva para la altura ni para el gráfico, que usa `buildSeriesPlot`, el de la página.
3. **Los datos van en `structuredContent` y no en `_meta`.** Hay reportes de que ChatGPT no le pasa `_meta` a la tarjeta. A cambio, el modelo de ChatGPT ve el campo `tarjeta`; las instrucciones del servidor le piden no usarlo.
4. **Sin dependencias nuevas.** El protocolo con el chat son pocos mensajes y están en `card.js`. El paquete oficial `@modelcontextprotocol/ext-apps` pediría un empaquetado aparte.
5. **Las letras van adentro del documento** (unos 60 KB). El chat lo baja una vez. Si su política no las deja cargar, se usa la letra del sistema.
6. **Sin `ui.domain`.** Claude y ChatGPT piden valores distintos en ese campo, y uno equivocado impide mostrar la tarjeta en Claude. Sin él, cada chat usa su dirección por defecto.
7. **La dirección lleva número de versión** porque los chats la guardan. Un cambio en la tarjeta sube el número.

## Revisión de la tarjeta (Ivan, 22/12/2026 11:45 ART)

Ivan pegó una revisión del PR #176. Se verificó cada punto contra el código. Quedó así:

1. **El gráfico podía terminar en otra altura.** Reproducido: 7,27 m en grande y 7,40 m en el gráfico. Ahora se compara también el último punto dibujado.
2. **Sin gráfico, media tarjeta vacía en la computadora.** Las dos columnas quedan solo cuando hay gráfico.
3. **Medida del alto.** Se mide como el paquete oficial: una vez por cuadro, mirando la página y su cuerpo, con el alto del contenido. No se manda un tamaño con la tarjeta oculta.
4. **Error inesperado sin aviso.** La tarjeta recibe el error y el aviso. Si un error llega sin detalles, el aviso lo pone la tarjeta.
5. **El historial que nadie espera.** No se cancela: comparte el pedido con otras preguntas. `after()` de Next mantiene viva la función hasta que termina, y un error inesperado se informa aunque llegue tarde. La cancelación de verdad pide cambiar `upstream-cache.ts`, que usan las cuatro consultas, y va en otro PR.
6. **Una sola hora por pregunta.** La altura y el historial usan el mismo instante. La serie de 90 días se sigue leyendo dos veces: son 0,5 ms y evitarlo obligaría a pedir el historial después de la altura.
7. **La letra adentro del documento.** Se queda. El ejemplo de política de la norma no deja cargarla; el chat de referencia de la norma sí. Si se bloquea, sale la letra del sistema.

## Merge y deploy

Solo con OK de Ivan fijado al SHA del head. El del PR #172 lo dio el 21/12/2026. Para el PR #176 no hay ninguno todavía.
