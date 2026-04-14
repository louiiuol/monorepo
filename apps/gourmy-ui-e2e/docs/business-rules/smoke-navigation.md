# Business Rules - smoke-navigation

## Purpose

Ensure the main UI entrypoint renders an expected title-level marker in a real browser session.

## Invariants

- Root page `/` must be reachable during e2e runs.
- Smoke test must assert text presence in an `h1` element.

## Allowed Transitions

| From | To | Conditions |
| --- | --- | --- |
| test start | open root page | app server available |
| page open | assertion pass | `h1` contains expected text |

## Edge Cases

- Assertion text can become stale when homepage copy changes.
- Route prefix/proxy changes can break root navigation.

## Failure Cases

| Case | Error | Expected Behavior |
| --- | --- | --- |
| app unavailable | navigation timeout | test fails with page load error |
| text mismatch | assertion failure | test fails with locator expectation |

## Source Mapping

- Implementation/tests: [`apps/gourmy-ui-e2e/src/example.spec.ts`](../../src/example.spec.ts)
