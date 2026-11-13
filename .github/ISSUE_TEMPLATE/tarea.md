---
name: Tarea
about: Plantilla para tareas, features, bugs o deuda técnica de riometrics
title: ""
labels: ""
---

<!-- Un issue está listo (Status Ready) cuando tiene todo esto completo y, si es feature, el TL;DR de PO aprobado -->

## Contexto

<!-- Por qué hace falta este cambio y qué problema o necesidad resuelve. -->

## Objetivo

<!-- Qué se quiere lograr concretamente con esta tarea. -->

## Criterios de aceptación

<!-- Condiciones verificables que deben cumplirse para darla por terminada. -->

- [ ] 
- [ ] 

## Dónde tocar

<!-- Archivos, carpetas o módulos que existan en el repo (por ej. web/, server/, docs/). -->

## Cómo probar

<!-- Comandos exactos del repo según lo que toques. Los tests de web/ usan TZ=Pacific/Kiritimati. -->

- `web/`:
  ```bash
  cd web && npm ci && npm run lint && npm run typecheck && npm test && npm run build
  cd web && npm run test:export
  ```
- `server/`:
  ```bash
  cd server && npm ci && npm run lint && npm run typecheck && npm test
  ```

## Fuera de alcance

<!-- Qué NO incluye esta tarea para evitar desvíos de alcance. -->

## Link al TL;DR de PO

<!-- OBLIGATORIO si es una feature, y debe estar aprobado por Ivan. Para bug, deuda, chore, docs o tests escribir: No aplica. -->
