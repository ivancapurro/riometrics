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

## Merge y deploy

Solo con OK de Ivan fijado al SHA del head. No hay ninguno todavía.
