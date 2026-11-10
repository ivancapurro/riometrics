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
