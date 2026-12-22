# 016 Seguridad de dependencias

Estado: en main. Issue #90 cerrado. PR #97. Lo ampliaron los PRs #146, #147 y #150, sin issue.

## Por qué

Endurecer la cadena de dependencias sin pagar. Lo recomendó Bastion y lo aprobó Ivan.

## Alcance

- `.github/dependabot.yml`: npm en `/web`, npm en `/server` y `github-actions` en `/`, semanal, un grupo por ecosistema y directorio, límite bajo de PRs abiertos.
- Los dos `package-lock.json` siguen en el repo y CI usa `npm ci`.
- `ci.yml` corre `npm audit --audit-level=high` en `web` y en `server`.
- Un job de gitleaks sin licencia paga, porque el secret scanning de GitHub no es gratis en un repo privado, que es lo que era en ese momento. Escanea los commits del PR.
- Nada pago y sin secretos nuevos.

Sumado en diciembre:

- Dependabot agrupa solo versiones minor y patch, y espera antes de proponer una versión nueva: 3 días para patch, 7 para minor y 14 para major. Las de seguridad salen enseguida (PR #146).
- Hook local de gitleaks en `.githooks/pre-commit`. Cada clon lo activa con `git config core.hooksPath .githooks`. El historial completo dio 0 fugas y dos falsos positivos, que están en `.gitleaksignore` (PR #147).
- CodeQL en cada PR y en cada push a main (PR #150). Reemplaza a Bugbot en la revisión de PRs, que está descripta en el README.

## Criterios de aceptación

Los cinco puntos de arriba, más: si el audit marca algo el día del PR, se arregla ahí o se documenta la excepción con motivo. CI verde.

## Fuera de alcance

Secret scanning con push protection de GitHub (no era gratis con el repo privado). Planes pagos.

## Preguntas abiertas

- El repo es público, y #90 lo daba por privado. Ivan contó el 22/12/2026 que estaba público para que CodeRabbit lo revise. Falta que diga si queda público. En privado se pierden CodeQL y el push protection de GitHub, que hoy está prendido.

OPERATIONS menciona un `overrides` de `zod` en `server/package.json` hasta que `@vercel/oidc` 3.x actualice `@vercel/cli-config`. Eso es una nota operativa, no una decisión nueva de #90.
