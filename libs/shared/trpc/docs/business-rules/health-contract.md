# Business Rules - health-contract

## Purpose

Define the shared health contract exposed by tRPC and consumed by application clients.

## Invariants

- Namespace is `health`.
- Procedure `status` returns `message` and ISO `timestamp`.
- Procedure `serverStats` returns `uptimeSeconds`, memory snapshot, and ISO `timestamp`.

## Accepted Inputs

| Input | Format | Constraints |
| --- | --- | --- |
| `status` query input | none | no arguments accepted |
| `serverStats` query input | none | no arguments accepted |

## Produced Outputs

| Output | Format | Guarantees |
| --- | --- | --- |
| status payload | object | deterministic keys and string timestamp |
| server stats payload | object | deterministic keys and numeric memory fields |

## Failure Cases

| Case | Error | Expected Behavior |
| --- | --- | --- |
| Procedure throws | tRPC error | consumer receives procedure error |
| Router drift between runtime and types | compile/runtime mismatch | must be prevented via shared export usage |

## Source Mapping

- Implementation: [`libs/shared/trpc/src/lib/routes/health.route.ts`](../../src/lib/routes/health.route.ts), [`libs/shared/trpc/src/lib/app-router.ts`](../../src/lib/app-router.ts)
- Validation/tests: [`apps/gourmy-api/src/trpc.spec.ts`](../../../../apps/gourmy-api/src/trpc.spec.ts)
