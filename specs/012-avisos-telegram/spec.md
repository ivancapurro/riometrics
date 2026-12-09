# 012 Avisos por Telegram

Estado: el canal público de Paso de la Patria está en producción (#32, #101, #103). #33 está reactivado y no se arranca con el stop. #88 es fase 2, sin aprobar.

## Por qué

Enterarse cuando el río entra o sale de alerta o de evacuación, sin entrar a la página, y sin guardar datos personales (story 9).

## Lo que está en main

Cron `0 17 * * *` (14:00 ART) en `riometrics-server`, `GET /api/cron/telegram`, con `Authorization: Bearer` y `CRON_SECRET`. Canal público https://t.me/Riometrics. La descripción del canal, en `docs/architecture.md`: «Avisos automáticos de la altura del río Paraná en Paso de la Patria con datos del INA. No es una alerta oficial.»

El PR #81 dice que el mensaje sale cuando Paso de la Patria cruza 6,50 m o 7,00 m, cuando sale de esos niveles, o cuando una tendencia nueva se sostiene dos lecturas. El proyecto es `server/`, no un `riometrics-api` nuevo. El estado va a un Blob privado de ese proyecto.

#101 (Ivan, 21/11/2026 20:57 ART): guardar la marca antes de enviar. Si falla el guardado, no se envía. Si Telegram falla después, no se reenvía: se acepta perder esa alerta y se loguea. Una corrección ya enviada no se repite cuando el INA publica otro valor.

#103: dos corridas solapadas no mandan la misma alerta. Escritura condicional en Blob (`ifMatch` / `allowOverwrite: false`). Si hay conflicto, la corrida perdedora no publica. Sigue valiendo guardar antes de enviar.

Secretos, solo nombres y solo Production: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`, `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN`. Nunca en el repo.

## #33, aviso privado si no coinciden

Reactivado por Ivan el 18/11/2026 23:13 ART: «#33: reactivar». Va después de #90 (ya cerrado) y #84 (sigue abierto). Compara la lectura matinal de Prefectura con la del INA de la misma fecha ART. Si difieren en más de 2 cm enteros (estricto), un mensaje privado a Ivan. Nunca al canal público. Con exactamente 2 cm, no hay mensaje. Fechas distintas o una lectura que falta: no hay aviso de diferencia. No se repite para la misma fecha.

P-10.1 quedó decidido en el issue original: más de 2 cm por dos semanas, y después se ajusta. El comentario del 18/11 no lo vuelve a citar.

Fuera de alcance, mismo comentario: el aviso extra de «INA no publicó a las 15» (P-10.2, no aprobado). El texto del mensaje privado necesita el OK de Ivan antes del merge. El chat lo configura Ivan a mano y nunca va en el repo ni en la doc (OPERATIONS lo repite).

El issue original pedía OK de diseño de Architect. No hay un comentario posterior a la reactivación que lo dé.

## #88, fase 2, sin aprobar

Borrador de PO: canal público por ciudad, o un grupo con Temas. PO se inclina por un canal por ciudad. Link en el sitio: «Unite al canal de alertas de [Ciudad] en Telegram» y, debajo, «No es una alerta oficial.». Una ciudad sin canal no muestra link. Un cruce se publica solo en el canal de esa ciudad. Costo $0.

Fuera: grupos y Temas, widget, QR, contadores, elegir ciudad dentro del bot, un canal con todas las ciudades, y analytics.

## Criterios de #32 que el PR #81 no repite en el body

El issue todavía lista, sin un OK fechado dentro del issue: P-9.2 (PO recomienda no tener horario de silencio, con aviso diario), P-9.3 (avisar cada cruce si oscila en el borde), P-9.4 (mensaje de corrección si el INA corrige). P-9.1 (b), dos lecturas, y P-9.5, avisar la salida, son lo que el PR #81 describe. No está en el issue la frase de Ivan que los elige.

## Preguntas abiertas

- P-9.2, P-9.3 y P-9.4 no tienen OK de Ivan escrito en #32. No afirmar que el código los cumple: este cambio no revisa el código.
- #33: falta el texto del mensaje privado, el GO de Architect posterior al 18/11, y P-10.2 sigue no aprobado. El stop de los issues del 28/11 impide arrancar.
- #88: Ivan no aprobó el borrador. Falta qué ciudades entran y si `t.me/Riometrics` queda solo para Paso de la Patria o pasa a ser general. También falta que Tech Lead confirme que vigilar otra serie sigue en $0.
