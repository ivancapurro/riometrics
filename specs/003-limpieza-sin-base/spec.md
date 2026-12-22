# 003 Limpieza: sin ingest ni base en el repo

Estado: en main. Issue #22 cerrado. PR #23, merge `736838a`. La base volvió después, solo para el historial de Prefectura en `server/` (#112, spec 011).

## Por qué

El código de Neon e ingest quedó sin uso cuando Ivan eligió el alcance mínimo (22/10/2026 23:41 ART). El 28/10 decidió borrarlo del repo.

## Alcance

Se borra del repo `src/`, `scripts/`, `db/`, `test/` del paquete raíz, el `package.json` de la raíz y los jobs `check` y `db` de CI. El job `web` queda. Neon no se borra: queda dormido fuera del repo. Solo Ivan puede borrar el proyecto, desde la consola de Neon.

## Fuera de alcance

`web/` no cambia. Ningún recurso de Neon.

## Criterios de aceptación

- El diff no toca `web/`.
- CI verde, solo con el job `web` (después se sumó `server/`; eso es posterior y está en OPERATIONS y en la spec 011).
- Un grep de `src/`, `scripts/`, `db/`, `@neondatabase` y `DATABASE_URL` solo encuentra la línea que dice que ese código se borró y que Neon quedó dormido. Dejó de valer con el PR #121 (02/12/2026), que sumó `server/db/` y `@neondatabase/serverless`.
- El conteo de tests cambia a propósito: desaparece la suite de la raíz. El issue lo marca como la excepción al punto 10 del autocontrol, cubierta por la decisión de Ivan.

## Preguntas abiertas

Ninguna en el issue. OPERATIONS lista un solo proyecto Neon, el de `prefectura_readings`, y no dice si es el que había quedado dormido o uno nuevo.
