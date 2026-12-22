# 020 WebMCP: decisiones

## Se hace (Ivan, 21/12/2026 22:42 ART)

Textual, en el chat: «quiero que sea consumible por llms via webmcps riometrics». A las 22:44, ante la pregunta de si además preparar un servidor MCP: «hagamos ambos». Esta spec es WebMCP. El servidor va en otro PR.

## Cómo quedó, a revisar en el PR #171

Ivan no eligió estos puntos: los propone el PR.

1. **Cuatro consultas**, de solo lectura, con nombres y campos en español como la página.
2. **Los datos salen del estado de la página** para su ciudad. Es la regla de las 22:02 del 21/12/2026: «que los datos de las alturas sean consistentes en todos lados».
3. **Los errores se devuelven**, no se lanzan: la guía de WebMCP de Chrome pide errores que el modelo pueda corregir.
4. **El registro de la prueba va en una etiqueta `meta`**, no en un header de `vercel.json`, así la CSP y su test no se tocan.

## Merge y deploy

Solo con OK de Ivan fijado al SHA del head. No hay ninguno todavía.
