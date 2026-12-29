# 020 Consultas para LLMs por WebMCP

Estado: PR #171, sin issue. Pedido directo de Ivan del 21/12/2026 22:42 ART.

## Por qué

Ivan quiere que un LLM pueda consultar riometrics. La spec 018 le da HTML, JSON-LD y `llms.txt` a quien lee la página sin ejecutar JavaScript. Con WebMCP, el asistente de un navegador que tiene la página abierta puede preguntarle los datos, sin leer la pantalla.

WebMCP es un borrador: la página registra herramientas en `document.modelContext` y el asistente las llama. No es un servidor MCP. Sirve solo con la página abierta.

## Las cuatro consultas

Todas son de solo lectura (`readOnlyHint`). `ciudad` es opcional y acepta los slugs de `CITIES` o el nombre escrito como lo escribe la gente. Sin ese dato, responden por la ciudad de la página.

| Nombre | Argumentos | Qué responde |
|---|---|---|
| `consultar_altura_actual` | `ciudad` | `altura_m`, `estado`, `fecha`, `hora_art`, `fuente`, `dato_viejo`, `aviso_dato_viejo`, `variacion_ina`, `variacion_prefectura` |
| `consultar_aguas_arriba` | `ciudad` | `puertos` (`puerto`, `altura_m`, `movimiento`, `variacion_m`, `fecha`, `hora_art`, `dato_viejo`), `orden`, `puertos_rio_paraguay` (los mismos campos que `puertos`; vacío salvo en Paso de la Patria y Corrientes), `nota_rio_paraguay`, `nota`, `fuente` |
| `consultar_historial_altura` | `ciudad`, `dias` (7, 30, 90 o 365; 30 si falta) | `dias`, `desde`, `hasta`, `maximo`, `minimo`, `faltan_dias`, `lectura_actual`, `fuente`, `lecturas` (`fecha`, `altura_m`) |
| `consultar_tendencia_ina` | `ciudad` | `escala`, `emitida`, `aviso_tendencia_vieja`, `puntos` (`fecha`, `minimo_m`, `medio_m`, `maximo_m`), `nota_escala`, `fuente`, `informe` |

Todas suman `ciudad`, `rio`, `provincia`, `nivel_alerta_m`, `nivel_evacuacion_m`, `aviso` y `pagina`. Las alturas van en metros, como número. `null` quiere decir que la fuente no da ese dato.

Los nombres y los campos son un contrato público: un asistente o el servidor MCP pueden depender de ellos. Cambiar uno pide una decisión fechada.

## Criterios de aceptación

1. Para la ciudad de la página, la altura es la misma que se ve en pantalla (spec 008, «lectura actual») y no se hace otro pedido. Para otra ciudad se usa la misma regla entre INA y Prefectura que en su página.
2. Una altura recordada de una visita anterior no se da como actual: la respuesta es un error que dice que el INA no responde.
3. Cada altura actual dice fecha, hora de Argentina, fuente y si es un dato viejo, con los umbrales de la página (40 h INA, 34 h Prefectura), medidos en el momento de la consulta. `hora_art` es `null` si el INA publicó la lectura sin hora.
4. Toda respuesta sobre una ciudad lleva «No es una alerta oficial» y la derivación a Defensa Civil y al Municipio.
5. Un argumento inválido o una fuente caída devuelven `{ error }` con un texto que el modelo puede leer. Los argumentos se validan en el código, porque el navegador no aplica el esquema.
6. Registrar las consultas no pide datos. Si el navegador rechaza una, no queda ninguna y la página sigue igual.
7. En un navegador sin WebMCP no pasa nada.
8. La CSP no cambia.

## La prueba de Chrome

En Chrome, WebMCP es una «origin trial»: para el público funciona solo si el HTML trae el registro del sitio. El registro lo saca Ivan (pasos en `docs/OPERATIONS.md`) y va en `ORIGIN_TRIAL_REGISTRATIONS`, en `web/src/lib/constants.ts`. Está cargado el de Chrome para `https://riometrics.info`, que vence el 24/05/2027 a las 21:00 ART. El de Edge no está.

## No entra

Herramientas que cambien algo en la página. El servidor MCP, que va en su propio PR. Lluvia, El Niño, satélite y «Hoy contra otros años».

## Límites conocidos

- La API cambia entre versiones de Chrome. Se usa solo `registerTool` con `signal`, que está desde Chrome 148.
- Un puerto de `consultar_aguas_arriba` que también es ciudad (por ejemplo, Corrientes) puede diferir unos centímetros de su `consultar_altura_actual`: la tira usa siempre Prefectura y la altura de la ciudad puede ser del INA. En la página pasa lo mismo. Cada respuesta dice su fuente.

## Preguntas abiertas

- Falta probarlo con un asistente real en la página publicada.
