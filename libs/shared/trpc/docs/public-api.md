# Public API - shared/trpc

## Stable Exports

| Export | Type | Stability | Description |
| --- | --- | --- | --- |
| `appRouter` | tRPC router | stable | root router mounted by API |
| `AppRouter` | TypeScript type | stable | client/server shared router contract |

## API Guarantees

- `AppRouter` reflects runtime router structure.
- `health.status` and `health.serverStats` are query procedures.

## Source of Truth

- Barrel file: [`libs/shared/trpc/src/index.ts`](../src/index.ts)
