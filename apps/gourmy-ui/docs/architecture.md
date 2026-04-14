# Architecture - gourmy-ui

## Context

- Primary users: web users of the Gourmy interface.
- Main entrypoints: [`apps/gourmy-ui/src/main.ts`](../src/main.ts), [`apps/gourmy-ui/src/main.server.ts`](../src/main.server.ts).
- Upstream dependencies: Angular runtime, `@shared/trpc` contract.
- Downstream consumers: browser clients.

## Module Boundaries

| Module | Responsibility | Depends on | Notes |
| --- | --- | --- | --- |
| `app` shell | bootstrap, routing, hydration | Angular core/router | `app.routes.ts` currently empty |
| `trpc-client` | API transport initialization | `@trpc/client`, `@shared/trpc` | SSR-aware URL resolution |
| `trpc-health` component | health and stats presentation | `trpcClient` | user-triggered fetch flow |

## Runtime Flow

1. App bootstraps Angular providers and router.
2. User clicks health test button in `TrpcHealthComponent`.
3. Component calls `health.status` and `health.serverStats` via tRPC.
4. UI updates state signals with success/error messages.

## Data Boundaries

- Input contracts: `AppRouter` from `@shared/trpc`.
- Output contracts: `health.status` and `health.serverStats` payloads.
- Persistence/cache: none (in-memory signal state only).

## Source Mapping

- Main code paths: [`apps/gourmy-ui/src/app/trpc-client.ts`](../src/app/trpc-client.ts), [`apps/gourmy-ui/src/app/components/trpc-health/trpc-health.component.ts`](../src/app/components/trpc-health/trpc-health.component.ts)
- Main tests: [`apps/gourmy-ui/src/app/app.spec.ts`](../src/app/app.spec.ts)
