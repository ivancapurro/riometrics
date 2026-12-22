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

Cualquier harness (Claude Code, Copilot, Antigravity, OpenCode, Cursor u otro) entra por `AGENTS.md` y lee la spec de su tarea antes de tocar código. `AGENTS.md` no carga `specs/` por defecto: hay que abrirla.

Solo toma issues en `Ready` del Project #3. El merge sigue requiriendo el OK explícito de Ivan sobre el SHA del head.

## Cómo se mantiene

Un PR que cambia el comportamiento actualiza su spec en el mismo PR: `spec.md` con lo que queda vigente, `decisiones.md` con quién lo aprobó y cuándo, el `status` de la tarea y la fila de `INDEX.md`. Si no hay issue, la tarea lleva el número del PR. Si no se sabe quién aprobó algo, se escribe eso.

El job `specs` del CI avisa cuando un PR cambia código de `web/` o `server/` y no toca `specs/`. Es un aviso: no bloquea el merge.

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
