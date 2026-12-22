# 000 Flujo spec-driven

Estado: en main desde el PR #115 (merge `aeacc84`, 29/11/2026). Las tres secciones de `AGENTS.md` que sumó ese PR se podaron en el PR #138 (04/12/2026); la regla que queda vigente es la de `decisiones.md`. No hay issue de GitHub: lo pidió Ivan directo, igual que el PR #114.

## Por qué

Cualquier harness tiene que poder retomar el trabajo desde el repo, sin una conversación previa. Hoy el negocio, las decisiones y los criterios estaban solo en issues.

## Alcance

- `specs/` con este README, el índice y una carpeta por iniciativa que ya existe en issues, comentarios o `docs/`.
- En `AGENTS.md`, las secciones `Session-start routine (any harness)`, `Change-tracking routine` y `Spec-driven workflow`. Ya no están: las sacó el PR #138. Hoy `AGENTS.md` dice en una línea que un cambio de comportamiento actualiza su spec en el mismo PR.
- `CLAUDE.md` sigue siendo `@AGENTS.md`.
- El PR de alta no tocó los bullets de `## Conventions (workflow)` (el PR #114 ya los cambió y está en main).
- Siguen vigentes async/await, Clean Code y SOLID, el review gate, el self-check del PR, el Project en `Ready`, el OK de Ivan para mergear y el hosting a $0.

## Fuera de alcance

En el alta: código de `web/` y `server/`, tests, CI y cualquier cambio de comportamiento. El stop de desarrollo que regía en ese momento lo levantó Ivan el 01/12/2026 23:49 ART (spec 019).

El aviso del CI es posterior (tarea 000-02).

## Reglas

El detalle operativo está en `specs/README.md`. Los issues son la cola. Las specs son el negocio.

## Criterios de aceptación

1. Hay una carpeta `specs/<NNN>-<slug>/` para cada iniciativa existente o aprobada, y cada issue no-PR del repo aparece en `specs/INDEX.md`.
2. Cada carpeta tiene `spec.md`, `decisiones.md` y al menos un task file con `status`.
3. `AGENTS.md` dice que el harness lee la spec de la tarea antes de implementar, sin editar los bullets de `## Conventions (workflow)`. Reemplazado el 04/12/2026 por la poda del PR #138.
4. El README de `specs/` dice el corte: issues = estado y cola; specs = negocio y decisiones.
5. Donde no hay decisión fechada, la spec tiene `Preguntas abiertas` y no inventa una.
6. El PR de alta no cambia aplicación, tests ni CI.

De la tarea 000-02:

7. Si un PR cambia código de `web/` o `server/` y no toca `specs/`, el CI muestra un aviso y no falla.
8. No avisa si solo cambian tests, dependencias o la configuración de las herramientas.

## Tareas

- 000-01 · Adoptar el flujo en el repo.
- 000-02 · Poner al día las specs y avisar en el CI.

## Preguntas abiertas

Ninguna sobre el flujo. Las de producto están en cada spec y reunidas en `specs/INDEX.md`.
