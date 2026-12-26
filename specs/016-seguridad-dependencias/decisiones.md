# 016 Dependencias: decisiones

## OK de Ivan (14/11/2026 13:30 ART)

Textual en #90: «OK issues para dependabot.yml semanal agrupado y lockfiles, se hacen cuando levante la pausa / OK sumar el paso de audit en CI y secret scanning solo si es gratis».

Dependabot alerts y security updates ya estaban prendidos en Settings ese 14/11. El repo es privado: por eso gitleaks en CI, no el push protection de GitHub.

El issue pedía tomarlo recién en `Ready`, con la pausa todavía puesta. Después se cerró con el PR #97.

## CodeRabbit a pedido en cada PR (Ivan, 22/12/2026 12:16 ART)

CodeRabbit dejó de revisar por su cuenta el 16/12/2026: el repo tiene menos de 10 estrellas. A la propuesta de pedirle la review con un comentario en cada PR, Ivan contestó «si hagamos eso». Los pasos están en `AGENTS.md` y en el README.

El mismo día, sobre el repo público: «el repo estaba público para que CodeRabbit haga un scan». No dijo si queda público.

## Más chequeos gratis (diciembre de 2026)

- **#146** (merge `5382b0d`, 09/12): cooldown y grupos solo minor y patch. El body no cita un OK de Ivan.
- **#147** (merge `54d3236`, 10/12): hook de gitleaks y `.gitleaksignore`. El body no cita un OK de Ivan.
- **#150** (merge `650bcaf`, 13/12): CodeQL. El body no cita un OK de Ivan.
- **#157** (merge `f9a2e10`, 15/12): el README cuenta cómo se revisan los PRs, sin Bugbot. El body dice que el texto lo pidió Ivan, sin hora.
