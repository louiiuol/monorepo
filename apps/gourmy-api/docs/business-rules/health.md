# Business Rules - health

## Purpose

Expose deterministic health and runtime statistics through tRPC for client connectivity checks.

## Invariants

- `health.status` always returns a constant functional message plus ISO timestamp.
- `health.serverStats` always returns non-negative uptime and memory snapshot.
- Health routes are mounted under `health` namespace in `appRouter`.

## Allowed Transitions

| From | To | Conditions |
| --- | --- | --- |
| process-start | healthy | app initialized and router mounted |
| healthy | healthy | repeated status/stats queries |

## Edge Cases

- Timestamp precision depends on Node runtime clock.
- Memory values are process-local and can vary rapidly between calls.

## Failure Cases

| Case | Error | Expected Behavior |
| --- | --- | --- |
| Router not mounted | missing tRPC endpoints | request fails at transport layer |
| Runtime exception in procedure | server error | query returns procedure error |

## Source Mapping

- Implementation: [`libs/shared/trpc/src/lib/routes/health.route.ts`](../../../../libs/shared/trpc/src/lib/routes/health.route.ts), [`libs/shared/trpc/src/lib/app-router.ts`](../../../../libs/shared/trpc/src/lib/app-router.ts), [`apps/gourmy-api/src/app.ts`](../../src/app.ts)
- Validation/tests: [`apps/gourmy-api/src/trpc.spec.ts`](../../src/trpc.spec.ts)
