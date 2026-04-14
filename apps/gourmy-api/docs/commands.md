# Commands - gourmy-api

## Workspace Scripts

| Command | Purpose | When to use |
| --- | --- | --- |
| `pnpm grm-api:serve` | Serve API in development | Local backend development |
| `pnpm grm-api:serve:prod` | Serve with production config | Production-like local checks |
| `pnpm grm-api:build` | Build API (development config) | Build validation |
| `pnpm grm-api:build:prod` | Build API (production config) | Release checks |
| `pnpm grm-api:docs:generate` | Generate tRPC docs in `shared/trpc` + HTTP docs in `gourmy-api` | Update route references after any handler change |

## Nx Commands

| Command | Purpose | Notes |
| --- | --- | --- |
| `pnpm nx serve gourmy-api` | Start API process | Depends on build target |
| `pnpm nx build gourmy-api` | Build API bundle | esbuild-based build |
| `pnpm nx test gourmy-api` | Run tests | runs `vitest` command target |
| `pnpm nx lint gourmy-api` | Run lint checks | Required before merge |
| `pnpm nx run gourmy-api:prune` | Prepare deployable output | includes lockfile + workspace modules |
