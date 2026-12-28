# GitHub Actions minutes

Reference for coding agents. Read it before pushing to a pull request and before changing `.github/workflows/`.

## Why

This repository is public, so its standard runners are free and **do not use** the 2,000 monthly minutes that Ivan's private repositories share. The rules still apply: they keep pull requests fast, and the minutes would count if the repository became private.

- Every job is rounded up to a whole minute: a 5-second job costs 1 minute.
- A job that fails or is cancelled still costs the time it ran.
- One Windows minute uses about 1.7 Linux minutes, and one macOS minute about 10.
- The GitHub spending limit is $0 and stays there. Do not suggest paying or changing the plan.
- Source: [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions).

## Working on a pull request

- Run the tests locally before you push. The commands are in `AGENTS.md`.
- Group the commits and push once, when the change is ready. Every push to an open pull request runs everything again.
- Do not push to see whether it passes, and do not add empty commits to run it again.
- When a job fails, read its log and run only that one again: `gh run rerun <id> --failed`.
- When jobs do not start and the message mentions payments or a spending limit, the code did not fail. Do not retry: tell Ivan.
- Saving minutes never means skipping checks: do not use `[skip ci]` or remove tests to spend less.

## Changing a workflow

Only with Ivan's OK.

- Group the small checks. One that takes seconds goes as a step of another job, not as its own job.
- Cancel the old runs of a pull request with `concurrency` and `cancel-in-progress: true`. Do not use it on jobs that publish or write data.
- Set `timeout-minutes` on every job. Without it, a stuck job can run for 6 hours.
- Use the dependency cache, and path filters when a change does not touch what the job tests.
- Use Linux. Use Windows or macOS only when the test cannot run on Linux.
- A `schedule` uses minutes even when nobody works: work out its monthly cost before adding one.

## In this repository

- `ci.yml` (`web`, `server`, `specs`) and `codeql.yml` run on every push to a pull request. `codeql.yml` also runs on every merge to `main`. Only `ci.yml` cancels the old runs of the same pull request.
- `ina-sin-dato.yml` and `redeploy-diario.yml` run once a day. `redeploy-diario.yml` publishes to production: never run it to test something.
