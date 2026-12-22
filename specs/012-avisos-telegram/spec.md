# 012 Avisos por Telegram

Estado: los avisos están detrás de un interruptor y apagados por defecto (PR #179, 22/12/2026). El canal público de Paso de la Patria está en main (#32, #101, #103) y el aviso privado de #33 también, desde el 09/12/2026. #88 es fase 2, sin aprobar.

## Por qué

Enterarse cuando el río entra o sale de alerta o de evacuación, sin entrar a la página, y sin guardar datos personales (story 9).

## Lo que está en main

Cron `0 17 * * *` (14:00 ART) en `riometrics-server`, `GET /api/cron/telegram`, con `Authorization: Bearer` y `CRON_SECRET`. Canal público https://t.me/Riometrics. La descripción del canal, en `docs/architecture.md`: «Avisos automáticos de la altura del río Paraná en Paso de la Patria con datos del INA. No es una alerta oficial.»

El PR #81 dice que el mensaje sale cuando Paso de la Patria cruza 6,50 m o 7,00 m, cuando sale de esos niveles, o cuando una tendencia nueva se sostiene dos lecturas. El proyecto es `server/`, no un `riometrics-api` nuevo. El estado va a un Blob privado de ese proyecto.

#101 (Ivan, 21/11/2026 20:57 ART): guardar la marca antes de enviar. Si falla el guardado, no se envía. Si Telegram falla después, no se reenvía: se acepta perder esa alerta y se loguea. Una corrección ya enviada no se repite cuando el INA publica otro valor.

#103: dos corridas solapadas no mandan la misma alerta. Escritura condicional en Blob (`ifMatch` / `allowOverwrite: false`). Si hay conflicto, la corrida perdedora no publica. Sigue valiendo guardar antes de enviar.

Estado ilegible (PR #165, 21/12/2026): si el estado guardado existe pero no se puede leer, la corrida guarda la lectura del día como nueva base, no publica nada en el canal y avisa solo al chat privado. Antes lo tomaba como primera vez y volvía a publicar el estado del día.

Interruptores (PR #179): `TELEGRAM_PUBLIC_ENABLED` para el canal y `TELEGRAM_PRIVATE_ENABLED` para el chat privado, cada uno por separado. Prenden solo con `true`. Criterios:

- Sin la variable, o con otro valor, no se llama a Telegram y no hace falta ninguna otra variable de Telegram. La respuesta es 200 con `sent: 0`.
- Con el canal apagado, la corrida sigue leyendo el INA y guardando la lectura y la tendencia. El último aviso guardado sigue siendo el último que el canal publicó de verdad.
- Al prender el canal no se publica lo que pasó mientras estuvo apagado, y no se corrige un aviso que nunca salió.
- Con el aviso privado apagado no se consulta a Prefectura desde este cron.
- La ingesta de Prefectura no depende de estos interruptores.

Secretos, solo nombres y solo Production: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`, `TELEGRAM_PRIVATE_CHAT_ID`, `CRON_SECRET`, `BLOB_READ_WRITE_TOKEN`. Nunca en el repo.

## #33, aviso privado si no coinciden

Reactivado por Ivan el 18/11/2026 23:13 ART: «#33: reactivar». Issue cerrado con el PR #145 (merge `ebf1894`, 09/12/2026). Corre en el mismo cron, después de los avisos públicos. Compara la lectura matinal de Prefectura con la del INA de la misma fecha ART. Si difieren en más de 2 cm enteros (estricto), un mensaje privado a Ivan. Nunca al canal público. Con exactamente 2 cm, no hay mensaje. Fechas distintas o una lectura que falta: no hay aviso de diferencia. No se repite para la misma fecha. Si Prefectura falla, no hay aviso y el canal público no se entera.

Texto que está en main: «riometrics, control interno: el 28/10 el INA dice 7,74 m y Prefectura 7,71 m (diferencia 3 cm). Revisá antes de confiar en el aviso público.»

Sin `TELEGRAM_PRIVATE_ENABLED` en `true`, o sin `TELEGRAM_PRIVATE_CHAT_ID`, en Production no se compara ni se manda nada, y el resto del cron funciona igual.

P-10.1 quedó decidido en el issue original: más de 2 cm por dos semanas, y después se ajusta. El comentario del 18/11 no lo vuelve a citar.

Fuera de alcance, mismo comentario: el aviso extra de «INA no publicó a las 15» (P-10.2, no aprobado). El texto del mensaje privado necesitaba el OK de Ivan antes del merge; ver preguntas abiertas. El chat lo configura Ivan a mano y nunca va en el repo ni en la doc (OPERATIONS lo repite).

El issue original pedía OK de diseño de Architect. No hay un comentario posterior a la reactivación que lo dé, y el PR #145 lo dejó como pendiente.

## #88, fase 2, sin aprobar

Borrador de PO: canal público por ciudad, o un grupo con Temas. PO se inclina por un canal por ciudad. Link en el sitio: «Unite al canal de alertas de [Ciudad] en Telegram» y, debajo, «No es una alerta oficial.». Una ciudad sin canal no muestra link. Un cruce se publica solo en el canal de esa ciudad. Costo $0.

Fuera: grupos y Temas, widget, QR, contadores, elegir ciudad dentro del bot, un canal con todas las ciudades, y analytics.

## Criterios de #32 que el PR #81 no repite en el body

El issue todavía lista, sin un OK fechado dentro del issue: P-9.2 (PO recomienda no tener horario de silencio, con aviso diario), P-9.3 (avisar cada cruce si oscila en el borde), P-9.4 (mensaje de corrección si el INA corrige). P-9.1 (b), dos lecturas, y P-9.5, avisar la salida, son lo que el PR #81 describe. No está en el issue la frase de Ivan que los elige.

Lo que hace el código de main: no tiene horario de silencio, porque corre una vez por día; avisa cada cruce entre una lectura y la siguiente; y manda una corrección si el INA cambia el valor que había disparado un aviso y ese aviso deja de valer. Coincide con lo que recomendó PO.

## Preguntas abiertas

- P-9.2, P-9.3 y P-9.4 no tienen OK de Ivan escrito en #32.
- #33: el PR #145 pidió el OK de Ivan al texto privado y el de Architect e Ivan a la variable `TELEGRAM_PRIVATE_CHAT_ID`. Se mergeó sin que quedara escrito ninguno de los dos. La variable no está cargada en Production (revisado el 22/12/2026), así que hoy el aviso privado no sale. P-10.2 sigue no aprobado.
- #88: Ivan no aprobó el borrador. Falta qué ciudades entran y si `t.me/Riometrics` queda solo para Paso de la Patria o pasa a ser general. También falta que Tech Lead confirme que vigilar otra serie sigue en $0.
