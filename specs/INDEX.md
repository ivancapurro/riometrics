# Índice de specs

Actualizado con el alta de `specs/` (rama de docs, sin cambio de comportamiento). La cola sigue siendo el Project https://github.com/users/ivancapurro/projects/3.

| Spec | Qué es | Issues | Tareas |
|---|---|---|---|
| [000-flujo-spec-driven](000-flujo-spec-driven/spec.md) | Este flujo para cualquier harness | — (pedido directo, sin issue) | 000-01 `done` en el PR de alta; el merge lo da Ivan |
| [001-lectura-ina](001-lectura-ina/spec.md) | Página estática, tendencia, logo, copy de fuentes | #12, #15, #46, #95 | done |
| [002-deploy-y-docs](002-deploy-y-docs/spec.md) | Hobby, deploys manuales, README y arquitectura | #13, #17, #20, #21 | done |
| [003-limpieza-sin-base](003-limpieza-sin-base/spec.md) | Borrar ingest y DB; Neon dormido | #22 | done |
| [004-grafico-historial](004-grafico-historial/spec.md) | Gráfico 7, 30, 90 y 365 días | #24, #36; PR #109 sin issue | done |
| [005-pronostico-ina](005-pronostico-ina/spec.md) | Pronóstico / tendencia del INA | #25 | done |
| [006-aguas-arriba](006-aguas-arriba/spec.md) | Tarjeta de una escala (hecha) y tira de 7 puertos (no) | #26; PR #44 no cierra #26 | #26 `blocked` |
| [007-compartir-whatsapp](007-compartir-whatsapp/spec.md) | WhatsApp y PWA: no se hace | #27 | done (cerrada sin construir) |
| [008-comparacion-y-dia](008-comparacion-y-dia/spec.md) | Otros años, picos, día elegido | #28, #76, #84, #91 | #84 `blocked` |
| [009-eventos-observados](009-eventos-observados/spec.md) | Eventos de prensa: cerrado sin construir | #29 | done (cerrada sin construir) |
| [010-lluvia-prevista](010-lluvia-prevista/spec.md) | Lluvia 7 días, Open-Meteo, solo Paso de la Patria | #30 | done |
| [011-prefectura](011-prefectura/spec.md) | Línea de Prefectura y los tres issues nuevos | #31, #78, #110, #111, #112, #118 | #110 #111 #118 `done`; #112 `blocked` |
| [012-avisos-telegram](012-avisos-telegram/spec.md) | Canal público, idempotencia, F10 y fase 2 | #32, #33, #88, #101, #103 | #33 #88 `blocked` |
| [013-ciudades-litoral](013-ciudades-litoral/spec.md) | Selector de 13 ciudades | sin issue; PR #41 | done |
| [014-enso-noaa](014-enso-noaa/spec.md) | Tarjeta El Niño / La Niña | sin issue; PR #50 | done |
| [015-satelite](015-satelite/spec.md) | NASA Worldview y el fallback | #87; PRs #51 #54 #57 | done (Ivan cerró #87) |
| [016-seguridad-dependencias](016-seguridad-dependencias/spec.md) | Dependabot, audit y gitleaks | #90 | done |
| [017-deuda-chica](017-deuda-chica/spec.md) | Deuda post-MVP chica | #77 | done |
| [018-paginas-ciudad-llm](018-paginas-ciudad-llm/spec.md) | Parte 1: `/ciudad/{slug}` para LLMs | #106 | `blocked` |
| [019-mapa-estaciones-ina](019-mapa-estaciones-ina/spec.md) | Mapa de estaciones del INA | #113 | `blocked` |

## Issues cubiertos

#12 #13 #15 #17 #20 #21 #22 #24 #25 #26 #27 #28 #29 #30 #31 #32 #33 #36 #46 #76 #77 #78 #84 #87 #88 #90 #91 #95 #101 #103 #106 #110 #111 #112 #113 #118.

Los pull requests no son iniciativas aparte cuando cierran uno de esos issues. Los que sí son iniciativa sin issue están en 004 (PR #109), 006 (PR #44, no cierra #26), 013, 014 y 015.

## Preguntas abiertas

Siguen en cada spec. Resumen:

1. **#113, mapa base.** Ivan aprobó el mapa, la licencia CC BY 4.0 y la atribución «Datos: INA» (28/11/2026 21:20 ART). El body dice que antes de Ready falta elegir el mapa base con Architect. El comentario de Architect del 28/11 propone OpenFreeMap y MapLibre y dice que no quedan preguntas técnicas. No hay un OK de Ivan fechado sobre ese mapa base.
2. **Dato viejo del INA, 34 h o 40 h.** El comentario de PO en #12 y el README dicen más de 34 h. `STALE_READING_AFTER_HOURS` en `web/src/lib/constants.ts` es 40, y #106 llama vigente a 40 h (INA) y 34 h (Prefectura) y pide no cambiarlo. No hay una decisión de Ivan que explique el paso.
3. **#106, copy de atraso.** PO pide «Atrasado: última lectura del DD/MM». El README vigente dice `Dato viejo: …`. No está unificado.
4. **#106, `llms.txt`.** Es opcional y no hay decisión de incluirlo. Las partes 2a/2b no están aprobadas. Sigue bloqueada por #33.
5. **#26.** P-3.1 (a) y reemplazar la tarjeta «Río arriba» no están aprobados (comentario del 18/11/2026 23:13 ART). La tira de 7 puertos no arranca.
6. **#25 frente al README.** El issue deja en provisorio el aviso a los 8 días y habla del pronóstico de Corrientes. El README dice 14 días en el Paraná (Corrientes a Rosario), 8 en Formosa y ninguno en el Uruguay. No hay una decisión fechada que los unifique. P-1.1 (default 30 días) quedó provisorio en #24; el PR #109 lo mantiene y no trae fecha del OK.
7. **#28, P-5.1.** Cuántos picos muestra el ranking: PO recomendó 10 y el issue no trae el OK de Ivan.
8. **#32, P-9.2, P-9.3 y P-9.4.** El issue los deja para Ivan. El PR #81 describe tendencia sostenida dos lecturas y avisos de salida, sin citar esas tres en el body.
9. **#33.** P-10.2 (avisar si el INA no publicó a las 15) no está aprobado. Falta el OK del texto del mensaje privado. El chat no va al repo. No hay un GO de Architect posterior a la reactivación del 18/11.
10. **#88.** Borrador sin aprobar. Ivan dijo «más adelante» (18/11/2026 23:13 ART). Falta qué ciudades entran y si `t.me/Riometrics` es solo Paso de la Patria.
11. **#84.** La nav móvil sigue abierta. El PR #100 usa `Refs #84` y no cierra los 8 tests extra de #83.
12. **#87.** Ivan lo cerró (18/11/2026 23:13 ART) sin dejar escrito si el `onError` actual alcanza.
13. **#29.** Cerrado sin construir. P-6.1, P-6.2 y P-6.3 no se decidieron. Si se reabre, siguen abiertas.
14. **#112.** El diseño (Neon Free, cada 2 h, gráfico aparte) tiene OK de Ivan (29/11/2026 00:21 ART). El ADR en `docs/adr/` todavía no está: el mismo comentario dice que se escribe cuando se levante el stop. Los criterios del issue seguían en borrador.
15. **#110 y #111.** Resuelto: aprobados el 28/11/2026 21:19 ART, arranque autorizado el 01/12/2026 21:38 ART e implementados el 01/12/2026 (reemplaza P-8.1).
16. **Ciudades, El Niño y satélite.** No tienen issue. El comportamiento vigente está en el README y en `docs/architecture.md`. No hay una fecha de aprobación de Ivan en un issue.
17. **Dominio propio.** #20 y #21 dicen que `riometrics.ar` lo gestiona Bastion. `docs/OPERATIONS.md` no lo confirma.
18. **#20, el click del alta.** El nombre que quedó documentado es `riometrics` (README y OPERATIONS). El issue no tiene un comentario con la fecha en que Ivan apretó Deploy.
19. **`docs/deploy-vercel.md`.** OPERATIONS dice que esa guía no documenta el alta de `riometrics-server`.
20. **#77.** Cerrado por el PR #80. Este spec no recontrasta cada ítem de deuda contra el código.
