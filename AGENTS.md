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
