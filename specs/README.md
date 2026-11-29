# specs/

Cada capacidad tiene una carpeta `specs/<NNN>-<slug>/` con:

- `spec.md`: qué y por qué, alcance y criterios de aceptación. Es la fuente de verdad del negocio.
- `decisiones.md`: decisiones ya tomadas, con quién las aprobó y la fecha. Una decisión posterior manda sobre `spec.md`. Si no hay ninguna fechada, el archivo lo dice.
- `tasks/<id>-<slug>.md`: una tarea por archivo, con front-matter. El `status` de main solo puede ser `todo`, `blocked` o `done`.

`INDEX.md` lista las carpetas y qué issue cubre cada una.

## Issues y specs

No es lo mismo.

- El **issue** y el Project (https://github.com/users/ivancapurro/projects/3) son la cola y el estado: `Backlog`, `Ready`, `In progress`, `In review`, `Done`, `Paused`. Se trabaja solo un issue en `Ready`, con el flujo de `AGENTS.md`.
- La **spec** es la fuente de verdad del negocio, de las decisiones y de los criterios de aceptación. Eso no puede vivir solo en el issue.

Si el issue y la spec no coinciden, manda `decisiones.md` y después `spec.md`. El issue sigue diciendo si se puede arrancar.

## Cómo entrar

Cualquier harness (Claude Code, Copilot, Antigravity, OpenCode, Cursor u otro) entra por `AGENTS.md`, sección `Session-start routine (any harness)`, y lee la spec de su tarea antes de tocar código.

Hoy hay un stop de desarrollo, dicho en los issues #110, #111, #112 y #113 (28 y 29/11/2026): aunque una spec esté aprobada, no se implementa hasta que Ivan diga que se retoma y elija la herramienta. El merge sigue pidiendo su OK sobre el SHA del head.

## Estado

```bash
rg -n '^status:' specs/*/tasks/
rg -l '^status: blocked' specs/*/tasks/
rg -n '^issue: 113$' specs/*/tasks/
```

«En curso» es un PR abierto, no un valor de `status`.

## Qué no es esto

No hay grupos de PR con lock de rama, ni migraciones de EF, ni cliente de escritorio. Una issue, un PR, un worktree. Nada se mergea ni se despliega sin el OK de Ivan. El hosting sigue en $0.

## Preguntas abiertas

Cuando falta una decisión o un criterio, la spec lo dice bajo `Preguntas abiertas`. No se inventa. El índice las junta al final de `INDEX.md`.
