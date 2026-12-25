# 000 Flujo spec-driven: decisiones

## Sin issue (Ivan, pedido directo de este cambio)

No hay número de issue. El pedido es de docs: el mismo flujo de specs que ya usa Supermarket-BE, adaptado a riometrics, sin copiar locks de grupos de PR, migraciones de EF ni el cliente WPF.

## Poda de `AGENTS.md` (Ivan, 04/12/2026 12:06 ART)

PR #138, con el OK de Ivan que cita su body. Salen de `AGENTS.md` la rutina de inicio de sesión, la de seguimiento de cambios y el flujo spec-driven, y `specs/` deja de cargarse por defecto. El PR no borró ni cambió ninguna spec.

Después de esa poda casi ningún PR de código actualizó su spec.

## Poner al día las specs y avisar en el CI (Ivan, 21/12/2026 21:51 ART)

Pedido directo, sin issue. Ivan aprobó un PR que pone las specs al día y suma un aviso en el CI cuando cambia el código sin tocar su spec. El aviso no bloquea el merge.

## Documentación de librerías y APIs (Ivan, 24/12/2026 11:16 ART)

Pedido directo, sin issue. `AGENTS.md` suma la sección «Documentation» con el texto de Ivan: usar Context7 y la documentación oficial, en la versión exacta del proyecto, y no dar por hecho que una API existe sin verificarla.

El 25/12/2026 Ivan pidió que el repo configure Context7. Quedan `.mcp.json` (Claude Code) y `.cursor/mcp.json` (Cursor) con el servidor remoto, sin clave. Los agentes de Cursor en la nube no leen ese archivo: ahí se agrega en su dashboard.

## Qué no se decidió en el alta

- No se levantaba el stop de desarrollo que decían los issues #110, #111, #112 y #113. Ivan lo levantó después, el 01/12/2026 23:49 ART (spec 019).
- No se cambia el flujo de `Ready` ni el OK de merge atado al SHA (eso ya está en `AGENTS.md` por el PR #114, merge `3978ed2`).
