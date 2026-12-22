# 012 Telegram: decisiones

## Post-MVP y después entregado

El 11/11/2026 un comentario de #32 lo deja para después del cierre del MVP. El PR #81 después lo cierra (`Closes #32`) y está mergeado. La decisión que manda para el canal público es la que quedó en main, no esa pausa.

## Como mucho una vez (Ivan, 21/11/2026 20:57 ART)

Issue #101. Se guarda la marca antes de llamar a Telegram. Pérdida aceptada, duplicado no. PR #102.

## Corridas solapadas

#103 no trae una frase nueva de Ivan: pide que dos corridas no dupliquen, manteniendo #101. PR #104. `docs/architecture.md` describe el `ifMatch` y el conflicto de ETag.

## #33 reactivado, P-10.2 no (Ivan, 18/11/2026 23:13 ART)

Textual: «#33: reactivar». Fuera de alcance el aviso de «INA no publicó a las 15». El texto privado necesita OK antes del merge. El chat no se documenta.

Implementado en el PR #145 (merge `ebf1894`, 09/12/2026). El body lista como pendientes el OK de Ivan al texto y el de Architect e Ivan a la variable nueva. No hay registro de esos OK en el repo ni en GitHub.

P-10.1 (más de 2 cm, estricto, por dos semanas) está en el body original como ya decidido. El comentario del 18/11 no lo repite ni lo cambia.

## #88 más adelante (Ivan, 18/11/2026 23:13 ART)

Textual: «#88: más adelante». Queda en fase 2. El 13/11 a las 11:49 ART, según el body, Ivan frenó el link al canal actual porque necesitaba más definición. El cron sigue.

## Estado ilegible: no publicar de nuevo (Ivan, 21/12/2026 20:51 ART)

PR #165, merge `177e1a2`. Ivan aprobó por chat que, si el estado se corrompe, no se publique en el canal y el aviso vaya solo al chat privado. No hay issue.

## Interruptores, apagados por defecto (Ivan, 22/12/2026 12:11 ART)

PR #179, sin issue. Textual: «El Telegram por ahora no va a salir a producción, así que podemos ponerle bajo alguna especie de feature flag o algo de eso». El canal público ya estaba publicando desde el 13/11/2026, con el último aviso el 16/12/2026. Hay un interruptor para el canal y otro para el aviso privado.

El mismo día a las 12:28 ART, a la pregunta de apagar el canal público o dejarlo prendido, Ivan contestó que lo apague. Al deployar, los dos quedan apagados y no se carga ninguna de las dos variables.

## Lo que no está

No hay OK escrito en el issue para P-9.2, P-9.3 y P-9.4.
