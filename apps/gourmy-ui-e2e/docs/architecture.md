# Architecture - gourmy-ui-e2e

## Context

- Primary users: developers validating web app behavior.
- Main entrypoint: Playwright specs under [`apps/gourmy-ui-e2e/src`](../src).
- Upstream dependencies: Playwright, running `gourmy-ui` app server.
- Downstream consumers: CI and local quality checks.

## Module Boundaries

| Module | Responsibility | Depends on | Notes |
| --- | --- | --- | --- |
| Playwright specs | user-journey assertions | browser runtime | test definitions only |
| e2e target orchestration | start app + run tests | Nx target graph | depends on `gourmy-ui:serve` |

## Runtime Flow

1. Nx e2e target starts dependent app serve target.
2. Playwright executes configured spec files.
3. Reports and artifacts are written to [`dist/.playwright`](../../../dist/.playwright).

## Data Boundaries

- Input contracts: browser pages rendered by `gourmy-ui`.
- Output contracts: pass/fail test results and HTML reports.
- Persistence/cache: report artifacts in [`dist/.playwright`](../../../dist/.playwright).

## Source Mapping

- Main specs: [`apps/gourmy-ui-e2e/src/example.spec.ts`](../src/example.spec.ts)
- Project config: [`apps/gourmy-ui-e2e/project.json`](../project.json)
