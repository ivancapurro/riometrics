# 001 Lectura del INA en la página

Estado: en main. Issues #12, #15, #46 y #95 cerrados. La actualización automática entró por los PRs #58 y #161, sin issue.

## Por qué

Ivan decidió el 2026-10-22 a las 23:41 ART un alcance mínimo: sin base de datos, sin backend y sin secretos. La página lee al INA desde el navegador.

## Alcance

Una página Next en `web/`. Nació como export estático; desde el PR #130 (spec 018) `/ciudad/{slug}` se genera con ISR, y desde el 21/12/2026 también `/`. Muestra la altura, el estado según los niveles de la ciudad, la antigüedad, el aviso de dato viejo y la tendencia. El detalle de cómo está armado hoy está en el README y en `docs/architecture.md` (tope de 2 MiB, timeout 15 s, un reintento de red, texto y no HTML).

La tendencia, si falta ayer, compara contra la última lectura anterior de hasta 7 días inclusive (issue #15).

El logo, las siglas expandidas y la hora «por la mañana» cuando el sello es 00:00 son el issue #46.

La línea de la tarjeta de estado dice «Fuentes:», no «Umbrales:», para Prefectura e INA (issue #95).

## Actualización automática (PR #58 y PR #161)

La página abierta vuelve a pedir los datos cada 30 minutos y cuando la pestaña recupera el foco o vuelve a estar visible. No pide nada mientras la pestaña está oculta, y dos avisos seguidos con menos de 3 s cuentan como uno.

Desde el PR #161 hay un solo disparador para toda la página. Se actualizan juntos la lectura, el gráfico, Prefectura, la tira «Aguas arriba», el día elegido, el historial de Prefectura, la tendencia del INA, el mapa y la comparación con otros años. Antes solo se actualizaba la lectura principal, y el resto quedaba con datos del día anterior.

Un refresco no muestra «Cargando», conserva el día pasado elegido y, si falla, deja el último dato válido. Hay como mucho un pedido en curso y uno pendiente por panel.

## Fuera de alcance de #12

Tendencia de 6 h y Prefectura (esta última es la spec 011, y puede ser la lectura principal desde #110). Deploy (spec 002).

## Criterios de aceptación

De #12, más el comentario de PO del 2026-10-23:

1. `next build` produce un sitio estático, sin route handlers ni server actions. Reemplazado por el GO a ISR de la spec 018 (Architect, 23/11/2026).
2. El fetch usa `credentials: 'omit'`, timeout con `AbortSignal`, un reintento ante error de red, tope de tamaño antes de parsear, y siempre https.
3. Parser puro: decimal estricto, rango -2..20 m (era 15 hasta el PR #192, pendiente del OK de Ivan), timestamps UTC, lo inválido se descarta. 7,00 m son 700 cm.
4. Estados distintos: cargando, INA no responde (con Reintentar, sin números), sin dato («El INA no tiene lecturas recientes», nunca 0 m), dato viejo, y ok.
5. Todo texto. Sin `dangerouslySetInnerHTML` ni `innerHTML`.
6. Headers en `web/vercel.json`, con CSP y `Referrer-Policy: no-referrer`. Si `script-src` necesita `'unsafe-inline'`, queda documentado el riesgo (está en `docs/architecture.md`).
7. Tests con fetch mockeado, sin red en CI.
8. Dato viejo, según el comentario de PO: más de 34 h desde las 06:00 ART del día de la lectura. Reemplazado en main por 40 h (PR #58). Ver preguntas abiertas.
9. Niveles de Paso de la Patria en ese comentario: por debajo de 6,50 m, alerta desde 6,50 y menos de 7,00, evacuación desde 7,00. El README de main dice los mismos cortes con otros rótulos («Debajo del nivel de alerta», «Sobre nivel de alerta», «Sobre nivel de evacuación»).
10. Metros con coma y dos decimales. Horas en ART. Desde 48 h, «hace N días». Se lee en el celular sin zoom.

De #15 (decisiones del 2026-10-23 01:38 y 01:40 ART, vía CoS):

1. Base de ayer: el texto no lleva paréntesis.
2. Base de 2 a 7 días inclusive: se agrega « (en N días)».
3. Más de 7 días, o sin lectura anterior: no hay tendencia.
4. «Igual» solo con 0 cm, sin cm/día.
5. Si la lectura mostrada es vieja, la base es la anterior a esa y el aviso de dato viejo sigue arriba.
6. Los días se cuentan por fecha calendario ART. Una lectura rechazada no sirve de base.
7. No se usa «vs».

De #46: el logo se ve en 320, 360 y 1280 sin scroll horizontal; favicon «Ri»; «Fuentes y siglas» lista solo las siglas de esa página; no aparece «a las 00:00» ni «a las 6:00» cuando el sello es 00:00; sin librerías nuevas y sin tocar la CSP.

De #95: la tarjeta muestra `Fuentes: Prefectura e INA (Inst. Nacional del Agua)`.

## Preguntas abiertas

- El comentario de PO en #12 dice que el INA está viejo a las 34 h. El PR #58 (merge `ad79365`, 09/11/2026) lo subió a 40, que es `STALE_READING_AFTER_HOURS` en `web/src/lib/constants.ts`, y el issue #106 lo trata como umbral vigente y pide no cambiarlo. El PR no cita un OK de Ivan ni da el motivo.
- El comentario de #12 habla de «lectura matinal del DD/MM». #46 cambió el copy a «por la mañana» cuando el sello es 00:00, y «a las HH:MM» si hay hora real. El README describe eso. No hay en #46 una fecha de OK distinta de «PR chico ya aprobado por Ivan», sin hora.
