# 000 Flujo spec-driven

Estado: la carpeta y las secciones de `AGENTS.md` entran en el PR de docs que crea `specs/`. No hay issue de GitHub: lo pidió Ivan directo, igual que el PR #114.

## Por qué

Cualquier harness tiene que poder retomar el trabajo desde el repo, sin una conversación previa. Hoy el negocio, las decisiones y los criterios estaban solo en issues.

## Alcance

- `specs/` con este README, el índice y una carpeta por iniciativa que ya existe en issues, comentarios o `docs/`.
- En `AGENTS.md`, las secciones `Session-start routine (any harness)`, `Change-tracking routine` y `Spec-driven workflow`.
- `CLAUDE.md` sigue siendo `@AGENTS.md`.
- No se tocan los bullets de `## Conventions (workflow)` (el PR #114 ya los cambió y está en main).
- Siguen vigentes async/await, Clean Code y SOLID, el review gate, el self-check del PR, el Project en `Ready`, el OK de Ivan para mergear y el hosting a $0.

## Fuera de alcance

Código de `web/` y `server/`, tests, CI y cualquier cambio de comportamiento. El stop de desarrollo sigue.

## Reglas

El detalle operativo está en `specs/README.md`. Los issues son la cola. Las specs son el negocio.

## Criterios de aceptación

1. Hay una carpeta `specs/<NNN>-<slug>/` para cada iniciativa existente o aprobada, y cada issue no-PR del repo aparece en `specs/INDEX.md`.
2. Cada carpeta tiene `spec.md`, `decisiones.md` y al menos un task file con `status`.
3. `AGENTS.md` dice que el harness lee la spec de la tarea antes de implementar, sin editar los bullets de `## Conventions (workflow)`.
4. El README de `specs/` dice el corte: issues = estado y cola; specs = negocio y decisiones.
5. Donde no hay decisión fechada, la spec tiene `Preguntas abiertas` y no inventa una.
6. El PR no cambia aplicación, tests ni CI.

## Tareas

- 000-01 · Adoptar el flujo en el repo (este PR de docs).

## Preguntas abiertas

Ninguna sobre el flujo. Las de producto están en cada spec y reunidas en `specs/INDEX.md`.
