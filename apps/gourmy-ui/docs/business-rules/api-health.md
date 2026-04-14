# Business Rules - api-health

## Purpose

Expose a user-facing connectivity check between the UI and API over tRPC.

## Invariants

- Health button sets loading state before any network call.
- UI resets previous server stats before a new request.
- Success message must include API timestamp.
- Failure message must instruct operator to verify `gourmy-api` availability.

## Allowed Transitions

| From | To | Conditions |
| --- | --- | --- |
| idle | loading | user clicks test button |
| loading | success | both tRPC queries resolve |
| loading | error | at least one tRPC query throws |

## Edge Cases

- SSR execution uses absolute `http://localhost:3000/trpc` URL.
- Browser execution uses relative `/trpc` URL.
- Partial data is not accepted; both procedures are fetched as one unit.

## Failure Cases

| Case | Error | Expected Behavior |
| --- | --- | --- |
| API down | network/query failure | set failure messages and stop loading |
| Invalid stats payload | runtime mismatch | treated as request failure path |

## Source Mapping

- Implementation: [`apps/gourmy-ui/src/app/trpc-client.ts`](../../src/app/trpc-client.ts), [`apps/gourmy-ui/src/app/components/trpc-health/trpc-health.component.ts`](../../src/app/components/trpc-health/trpc-health.component.ts)
- Validation/tests: [`apps/gourmy-ui/src/app/app.spec.ts`](../../src/app/app.spec.ts)
