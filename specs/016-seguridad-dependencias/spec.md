# 016 Seguridad de dependencias

Estado: en main. Issue #90 cerrado. PR #97.

## Por qué

Endurecer la cadena de dependencias sin pagar. Lo recomendó Bastion y lo aprobó Ivan.

## Alcance

- `.github/dependabot.yml`: npm en `/web`, npm en `/server` y `github-actions` en `/`, semanal, un grupo por ecosistema y directorio, límite bajo de PRs abiertos.
- Los dos `package-lock.json` siguen en el repo y CI usa `npm ci`.
- `ci.yml` corre `npm audit --audit-level=high` en `web` y en `server`.
- Un job de gitleaks sin licencia paga, porque el secret scanning de GitHub no es gratis en un repo privado. Escanea el diff del PR.
- Nada pago y sin secretos nuevos.

## Criterios de aceptación

Los cinco puntos de arriba, más: si el audit marca algo el día del PR, se arregla ahí o se documenta la excepción con motivo. CI verde.

## Fuera de alcance

Secret scanning con push protection de GitHub (no es gratis acá). Planes pagos.

## Preguntas abiertas

Ninguna en el issue. OPERATIONS menciona un `overrides` de `zod` en `server/package.json` hasta que `@vercel/oidc` 3.x actualice `@vercel/cli-config`. Eso es una nota operativa, no una decisión nueva de #90.
