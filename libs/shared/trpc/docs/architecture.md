# Architecture - shared/trpc

## Context

- Main consumers: [`apps/gourmy-api`](../../../../apps/gourmy-api), [`apps/gourmy-ui`](../../../../apps/gourmy-ui).
- Responsibility boundary: tRPC init, route composition, exported router type.
- Dependencies allowed: `@trpc/server`.

## Internal Modules

| Module | Responsibility | Public/Private | Depends on |
| --- | --- | --- | --- |
| `trpc.ts` | initialize tRPC factory | public | `@trpc/server` |
| `routes/health.route.ts` | health and stats procedures | public | tRPC factory + Node runtime |
| `app-router.ts` | aggregate root router and exported type | public | route modules |

## Data & Control Flow

1. `t` is created via `initTRPC.create()`.
2. Feature routers (currently `health`) are composed into `appRouter`.
3. API server mounts `appRouter`; UI client consumes `AppRouter` type.

## Constraints

- Router contract changes are breaking for both API and UI consumers.
- Procedure payloads should remain serializable and deterministic.

## Source Mapping

- Main code paths: [`libs/shared/trpc/src/lib/trpc.ts`](../src/lib/trpc.ts), [`libs/shared/trpc/src/lib/routes/health.route.ts`](../src/lib/routes/health.route.ts), [`libs/shared/trpc/src/lib/app-router.ts`](../src/lib/app-router.ts)
- Consumer references: [`apps/gourmy-api/src/app.ts`](../../../../apps/gourmy-api/src/app.ts), [`apps/gourmy-ui/src/app/trpc-client.ts`](../../../../apps/gourmy-ui/src/app/trpc-client.ts)
