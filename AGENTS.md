# AGENTS.md

Riometrics reports river heights for 13 cities in Argentina's Litoral. The repo has two packages: `web/` (the site) and `server/` (the API).

Node `^22.18.0`. Package manager: `npm`. Linter: Biome. Web tests use `TZ=Pacific/Kiritimati`.

```bash
cd web && npm ci && npm run lint && npm run typecheck && npm test && npm run build
cd web && npm run test:export

cd server && npm ci && npm run lint && npm run typecheck && npm test
```

## Rules

- **Code quality**: Apply Clean Code and SOLID everywhere, tests included. Keep functions short and at one level of abstraction. Depend on injected collaborators. Use <=3 parameters and no boolean flags. Use intention-revealing names and named constants, not magic values. Throw specific errors (no swallowed catches); pass `AbortSignal` through cancellable work. Tests: Arrange/Act/Assert, behavior-based names, data from builders/factories.
- **Async**: Inside `try`/`catch`, use `return await` so rejections are caught locally. A deliberate `void promise` needs a reason comment.
- **Scope**: No behavior change without Ivan's explicit OK; keep the suite green with the same test count.
- **Review & release**: Tech Lead reviews every change; Architect reviews security/DB changes; CI is green. Never merge or deploy to production without Ivan's explicit OK tied to the exact PR head SHA (earlier OKs do not cover later pushes). Deploy manually from the box via Vercel CLI or API, never from WSL. Production is `riometrics.info` (branch `main`); `riometrics.vercel.app` is dev (branch `dev`). How to publish each one: `docs/OPERATIONS.md`.
- **Workflow**: Work only from `Ready` issues on https://github.com/users/ivancapurro/projects/3 (stop and ask Ivan if not). One issue per PR, one git worktree per issue; delete branch and worktree after merge. PR body: `Closes #N` and a short self-check of these rules ticked against the diff.
- **Trying a web PR**: Before asking for the OK on a PR that touches `web/`, deploy its branch as a Vercel Preview and give Ivan that link. One OK for that SHA covers the merge, the production deploy of `web` and going back if it fails. A new commit needs a new Preview and a new OK. Docs-only PRs need no Preview and no deploy. Never create a Preview of `riometrics-server`: it shares production's Blob token. Steps: `docs/OPERATIONS.md`, «Del PR a producción».
- **Specs**: A behavior change updates its `specs/<NNN>-<slug>/` folder in the same PR (see `specs/README.md`).
- **GitHub Actions**: Read `docs/github-actions.md` before pushing to a PR or changing a workflow. Test locally, group commits, push once.
- **Cost & account**: Keep hosting at $0 (free plans only; no paid plans without Ivan's OK). Use only personal GitHub account `ivancapurro`.

Product specs live in `specs/` and ops docs in `docs/`; they are not loaded by default.

## Documentation

- Use Context7 MCP when working with external libraries, frameworks, SDKs or APIs.
- Prefer documentation matching the exact version used by the project.
- Do not assume APIs exist without verification.
- Use official documentation when available.
