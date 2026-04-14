# Architecture - gourmy-api

## Context

- Primary users: frontend clients and tooling calling HTTP/tRPC endpoints.
- Main entrypoint: [`apps/gourmy-api/src/main.ts`](../src/main.ts).
- Upstream dependencies: Express runtime, `@shared/trpc` router.
- Downstream consumers: `gourmy-ui` and any tRPC-compatible client.

## Module Boundaries

| Module | Responsibility | Depends on | Notes |
| --- | --- | --- | --- |
| app bootstrap | build express app and middleware | Express, `@shared/trpc` | mounts `/trpc` middleware |
| hello route | basic service identity response | Express | `GET /hello` returns static payload |
| node server | host/port runtime lifecycle | Node process env | starts listening socket |

## Runtime Flow

1. `createApp()` creates Express app.
2. tRPC middleware is mounted at `/trpc`.
3. Hello payload route is mounted at `/hello`.
4. `main.ts` listens on configured host/port.

## Data Boundaries

- Input contracts: tRPC procedures defined in `@shared/trpc`.
- Output contracts: JSON payloads from `/hello` and tRPC routes.
- Persistence/cache: none.

## Source Mapping

- Main code paths: [`apps/gourmy-api/src/app.ts`](../src/app.ts), [`apps/gourmy-api/src/main.ts`](../src/main.ts)
- Main tests: [`apps/gourmy-api/src/app.spec.ts`](../src/app.spec.ts), [`apps/gourmy-api/src/trpc.spec.ts`](../src/trpc.spec.ts)
- tRPC route docs (close to implementation): [`libs/shared/trpc/docs/api-reference.md`](../../../libs/shared/trpc/docs/api-reference.md)
- HTTP non-tRPC route docs: [`apps/gourmy-api/docs/http-api-reference.md`](./http-api-reference.md)
