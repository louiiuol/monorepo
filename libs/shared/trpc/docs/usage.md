# Usage - shared/trpc

## Access

- Alias: `@shared/trpc`

## Quick Start

```ts
import { appRouter, type AppRouter } from "@shared/trpc";
```

## Common Patterns

| Pattern | Use case | Example |
| --- | --- | --- |
| Server mounting | expose tRPC HTTP endpoint | pass `appRouter` to Express middleware |
| Typed client | type-safe UI procedure calls | use `AppRouter` with `createTRPCProxyClient` |

## Limits

- Contract changes must be coordinated across API and UI.
- Node-specific data (like process memory) should be documented per procedure.
