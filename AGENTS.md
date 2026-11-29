# AGENTS.md

## Coding rules

These rules apply to every change in this repo, tests included.

### Async / await

- An async function that calls another async function uses `await`. Inside `try` / `catch`, that includes `return await`, so the rejection is caught here.
- No floating promises. Every promise is awaited, returned with `await`, or explicitly marked `void` with a comment that gives the reason.
- Do not mix `.then()` chains with `async` / `await`.
- Exceptions: type declarations and interfaces, and `Promise.resolve` / `Promise.reject` stubs in tests.

### Clean Code and SOLID

Clean Code and SOLID apply everywhere, including tests.

UI work should follow the frontend-design skill in `.cursor/skills/frontend-design/`.

### Review gate

- The Tech Lead reviews the change.
- The Architect reviews security and database changes.
- CI is green.
- Nothing merges without Ivan's explicit OK.

### PR self-check

Every PR body includes this checklist, ticked against the diff:
- [ ] 1. Async. The rules above. No floating promises. No `.then()` mixed with `async` / `await`.
- [ ] 2. SRP. Functions stay around 20 lines, at one level of abstraction.
- [ ] 3. DIP. Depend on interfaces and injected collaborators. Do not construct services inside the logic that uses them.
- [ ] 4. OCP and ISP. Open for extension, closed for modification. Interfaces stay small and specific.
- [ ] 5. Parameters. At most 3. No boolean flag parameters. Use a parameter object when a call needs more.
- [ ] 6. Names. Intention-revealing names. Named constants instead of magic values.
- [ ] 7. Noise. No duplication, dead code, or commented-out code.
- [ ] 8. Errors. Specific errors. No swallowed catches. Pass `AbortSignal` through where the work can be cancelled.
- [ ] 9. Tests. Arrange / Act / Assert. Names describe the behavior. Build data with builders or factories. No `any` without a written justification.
- [ ] 10. Scope. No behavior change without Ivan's OK. The suite stays green with the same count.

## Context and tokens

- Before reading a whole file, grep and read only what is needed.
- To understand the whole project, a subagent looks and brings back only a summary.
- Show the diff, not the whole file.
- Do not repeat what was already decided in the session.
- When switching tasks, suggest `/compact` or a new session.
- Short answers by default.

## Build and test

Node `^22.18.0`, package manager `npm`, linter Biome.

- `web/` (tests use `TZ=Pacific/Kiritimati`):

```bash
cd web && npm ci && npm run lint && npm run typecheck && npm test && npm run build
cd web && npm run test:export
```

- `server/`:

```bash
cd server && npm ci && npm run lint && npm run typecheck && npm test
```

- CI: `.github/workflows/ci.yml` runs on every `pull_request` (`lint`, `typecheck`, `test`, `build`, `test:export`) without secrets.

## Conventions (workflow)

- Use one git worktree per issue.
- Delete the branch and its worktree after the PR is merged.
- Nothing is merged or deployed to production without Ivan's explicit OK (deploys are manual from the box via Vercel CLI or Vercel API, never from WSL).
- Never commit secrets, tokens, or `.env` files to the repository.
- Keep hosting and services at $0 (free/Hobby plans); never switch to paid plans without Ivan's OK.
- Use only the personal GitHub account `ivancapurro` for this repo; never a work GitHub account.
- Do not assume which tool or model runs a task (Grok cloud agent, Antigravity, Codex, OpenCode or any other). Ask Ivan which one to use for each task unless he already named it for that specific task, and never carry an earlier choice over to other work.
- Merge only with Ivan's explicit OK tied to the exact head SHA of the PR; an OK for an earlier SHA does not cover later pushes.

## Flujo de trabajo

- Work only from GitHub issues whose Status is `Ready` on the repo's Project: https://github.com/users/ivancapurro/projects/3
- `Ready` means a complete description (all sections of the issue template filled in) and, for features, an approved PO TL;DR.
- Every PR body must include `Closes #N` (GitHub closes the issue on merge; the Project workflows then move the item to `Done`).
- One issue per PR.
- Never merge: Ivan approves and merges.
- When the PR opens, move the issue to `In review` (the Project may do it automatically; if not, do it by hand). Project statuses are `Backlog`, `Ready`, `In progress`, `In review`, `Done`, `Paused`; set `In progress` when you start.
- If the issue is not `Ready`, or is `Paused` or `Backlog`, stop and ask Ivan instead of starting.
- Context and token rules are already defined in the `Context and tokens` section of this file (do not duplicate them).

## Session-start routine (any harness)

This file is the single entry point for every harness. `CLAUDE.md` only points here.

1. Read this file (`AGENTS.md`) in full.
2. Read `specs/README.md` and the row for the work in `specs/INDEX.md`.
3. When the work is a task, read its spec first: `specs/<NNN>-<slug>/spec.md`, `decisiones.md` in that folder, and the task file under `tasks/`. Then open the GitHub issue. The issue is the status and the work queue. The spec is the business source of truth.
4. If the issue is not `Ready` on the Project, or it is `Paused` or `Backlog`, or a development stop is in force, stop and ask Ivan. Do not start from the spec alone.
5. Inspect git status before making edits.
6. Do the requested work. The rules in `Conventions (workflow)` and `Flujo de trabajo` still apply, including which account and tool to use, one issue per PR, `$0` hosting, and Ivan's merge OK tied to the head SHA.
7. If a business rule or a decision changes, update that spec and `decisiones.md` in the same change, with who decided and the date. Do not change application behavior without Ivan's explicit OK.

## Change-tracking routine

When a significant feature or behavior is added, or a decision changes, update:

- `specs/<NNN>-<slug>/spec.md` and, when someone named in the decision approved it, `decisiones.md`
- any of `README.md`, `docs/architecture.md`, `docs/OPERATIONS.md`, or `docs/deploy-vercel.md` that would otherwise contradict the spec

Do not leave a new business rule or acceptance criterion only in the issue.

## Spec-driven workflow

Sources, when they disagree, in this order:

1. A later decision, written in `specs/<NNN>-<slug>/decisiones.md` with who approved it and the date. It overrides that spec.
2. The spec: `specs/<NNN>-<slug>/spec.md` (why, scope, acceptance criteria).
3. The GitHub issue and the Project (https://github.com/users/ivancapurro/projects/3): status and the work queue. They do not replace the spec.
4. `docs/` for how the running system is operated and deployed.

Each feature is one folder `specs/<NNN>-<slug>/` with `spec.md`, `decisiones.md`, and `tasks/<id>-<slug>.md`. Task front-matter has `id`, `title`, `spec`, `issue`, `status`, `blocked_by`, and `side`. On main, `status` is only `todo`, `blocked`, or `done`. An open pull request is not a fourth status in the file.

```bash
rg -n '^status:' specs/*/tasks/
rg -l '^status: blocked' specs/*/tasks/
rg -n '^issue: 113$' specs/*/tasks/
```

Where a decision or a criterion was not written down, the spec says so under `Preguntas abiertas`. Do not invent one. This repo does not use PR-group branch locks.
