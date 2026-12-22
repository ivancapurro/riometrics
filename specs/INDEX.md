# Índice de specs

Actualizado el 21/12/2026 contra main en `177e1a2`. La cola sigue siendo el Project https://github.com/users/ivancapurro/projects/3.

| Spec | Qué es | Issues | Tareas |
|---|---|---|---|
| [000-flujo-spec-driven](000-flujo-spec-driven/spec.md) | Este flujo para cualquier harness | — (pedido directo, sin issue) | done |
| [001-lectura-ina](001-lectura-ina/spec.md) | Lectura del INA, tendencia, logo, fuentes y refresco automático | #12, #15, #46, #95; PRs #58 y #161 sin issue | done |
| [002-deploy-y-docs](002-deploy-y-docs/spec.md) | Hobby, deploys manuales, dominio propio, dev, README y arquitectura | #13, #17, #20, #21; PR #173 sin issue | done |
| [003-limpieza-sin-base](003-limpieza-sin-base/spec.md) | Borrar ingest y DB (la base volvió solo para #112) | #22 | done |
| [004-grafico-historial](004-grafico-historial/spec.md) | Gráfico 7, 30, 90 y 365 días | #24, #36, #132, #139; PRs #109 y #162 sin issue | done |
| [005-pronostico-ina](005-pronostico-ina/spec.md) | Pronóstico / tendencia del INA | #25 | done |
| [006-aguas-arriba](006-aguas-arriba/spec.md) | Tira «Aguas arriba» (hecha); tarjeta «Río arriba» (sacada); lo que falta de #26 (no) | #26; PRs #44, #148, #149, #151 a #154, #156, #169 y #170 sin issue | lo que falta de #26 `blocked`; el resto done |
| [007-compartir-whatsapp](007-compartir-whatsapp/spec.md) | WhatsApp y PWA: no se hace | #27 | done (cerrada sin construir) |
| [008-comparacion-y-dia](008-comparacion-y-dia/spec.md) | Otros años, picos, día elegido | #28, #76, #84, #91; PR #167 sin issue | done |
| [009-eventos-observados](009-eventos-observados/spec.md) | Eventos de prensa: cerrado sin construir | #29 | done (cerrada sin construir) |
| [010-lluvia-prevista](010-lluvia-prevista/spec.md) | Lluvia 7 días, Open-Meteo, solo Paso de la Patria | #30 | done |
| [011-prefectura](011-prefectura/spec.md) | Línea de Prefectura, dato principal, tendencia e historial | #31, #78, #110, #111, #112, #118; PR #165 sin issue | done |
| [012-avisos-telegram](012-avisos-telegram/spec.md) | Canal público, idempotencia, aviso privado y fase 2 | #32, #33, #88, #101, #103 | #88 `blocked`; el resto done |
| [013-ciudades-litoral](013-ciudades-litoral/spec.md) | Selector de 13 ciudades | sin issue; PR #41 | done |
| [014-enso-noaa](014-enso-noaa/spec.md) | Tarjeta El Niño / La Niña | sin issue; PR #50 | done |
| [015-satelite](015-satelite/spec.md) | Sentinel-2, nivel normal contra última imagen | #87, #163; PRs #51, #54, #57 y #158 sin issue | done |
| [016-seguridad-dependencias](016-seguridad-dependencias/spec.md) | Dependabot, audit, gitleaks y CodeQL | #90; PRs #146, #147, #150 y #157 sin issue | done |
| [017-deuda-chica](017-deuda-chica/spec.md) | Deuda post-MVP chica | #77 | done |
| [018-paginas-ciudad-llm](018-paginas-ciudad-llm/spec.md) | Parte 1: `/ciudad/{slug}` para LLMs, y la altura en el HTML de `/` | #106; PR #168 sin issue | done |
| [019-mapa-estaciones-ina](019-mapa-estaciones-ina/spec.md) | Mapa de estaciones del INA | #113, #128, #133 | done |
| [020-webmcp](020-webmcp/spec.md) | Consultas de solo lectura para LLMs por WebMCP | sin issue; PR #171 | done |
| [021-servidor-mcp](021-servidor-mcp/spec.md) | Servidor MCP remoto para consultar desde ChatGPT y Claude | sin issue; PR #172 | done |

## Issues cubiertos

#12 #13 #15 #17 #20 #21 #22 #24 #25 #26 #27 #28 #29 #30 #31 #32 #33 #36 #46 #76 #77 #78 #84 #87 #88 #90 #91 #95 #101 #103 #106 #110 #111 #112 #113 #118 #128 #132 #133 #139 #163.

Los issues #116 y #127, «INA sin dato hoy», los abre y los cierra una GitHub Action. No son tareas.

Los pull requests no son iniciativas aparte cuando cierran uno de esos issues. Los que sí son iniciativa sin issue figuran en la tabla, más 013 (PR #41) y 014 (PR #50).

## Preguntas abiertas

Siguen en cada spec. Resumen, solo con las que siguen abiertas:

1. **#26, lo que falta.** Caudales, niveles y dato viejo por puerto, y P-3.1 (a). Falta que Ivan diga si se hace o se descarta. El issue figura cerrado, al parecer por accidente (spec 006).
2. **#33, aviso privado.** Está en main sin un OK registrado de Ivan al texto ni de Architect a la variable. No está escrito si `TELEGRAM_PRIVATE_CHAT_ID` ya se cargó en Production. P-10.2 (avisar si el INA no publicó a las 15) no está aprobado (spec 012).
3. **#88.** Borrador sin aprobar. Ivan dijo «más adelante» (18/11/2026 23:13 ART). Falta qué ciudades entran y si `t.me/Riometrics` es solo Paso de la Patria.
4. **#106, redirect.** El 308 sin `?ciudad=` quedó sin verificar en Preview. La app de ChatGPT y el Custom GPT no están aprobados. No hay registro de quién aprobó `llms.txt` (spec 018).
5. **Dato viejo del INA, 34 h o 40 h.** El PR #58 lo subió de 34 a 40 h el 09/11/2026, sin citar un OK de Ivan (spec 001).
6. **Repo público.** Las specs y OPERATIONS lo daban por privado. No está registrado cuándo cambió ni quién lo decidió (spec 016).
7. **#24 y #109.** P-1.1 (default de 30 días) quedó provisorio, y el OK de «7 días» no tiene fecha (spec 004).
8. **#25, P-2.1.** El código avisa a los 8 días de la emisión, sin un OK de Ivan fechado (spec 005).
9. **#28, P-5.1.** El ranking muestra 10 picos, como recomendó PO, sin un OK de Ivan (spec 008).
10. **#32, P-9.2, P-9.3 y P-9.4.** El código hace lo que recomendó PO, sin un OK de Ivan (spec 012).
11. **#87.** Ivan lo cerró (18/11/2026 23:13 ART) sin dejar escrito si el `onError` actual alcanza (spec 015).
12. **#29.** Cerrado sin construir. P-6.1, P-6.2 y P-6.3 no se decidieron. Si se reabre, siguen abiertas (spec 009).
13. **Ciudades, El Niño y satélite.** El origen de las tres no tiene issue ni una fecha de aprobación de Ivan (specs 013, 014 y 015).
14. **Links viejos.** Falta que Ivan elija si `riometrics.vercel.app` redirige un tiempo a riometrics.info antes de pasar a dev (spec 002).
15. **#20, el click del alta.** El issue no tiene un comentario con la fecha en que Ivan apretó Deploy (spec 002).
16. **`docs/deploy-vercel.md`.** OPERATIONS dice que esa guía no documenta el alta de `riometrics-server` (spec 002).
17. **#77.** Cerrado por el PR #80. La spec no recontrasta cada ítem de deuda contra el código (spec 017).
