# Commands - gourmy-ui

## Workspace Scripts

| Command | Purpose | When to use |
| --- | --- | --- |
| `pnpm grm-ui:serve` | Serve app in development | Local frontend development |
| `pnpm grm-ui:serve:prod` | Serve with production config | Production-like local checks |
| `pnpm grm-ui:build` | Build app (development config) | Build validation |
| `pnpm grm-ui:build:prod` | Build app (production config) | Release checks |

## Nx Commands

| Command | Purpose | Notes |
| --- | --- | --- |
| `pnpm nx serve gourmy-ui` | Start dev server | Uses `development` by default |
| `pnpm nx build gourmy-ui` | Build application | Uses `production` by default |
| `pnpm nx test gourmy-ui` | Run unit tests | Angular unit test executor |
| `pnpm nx lint gourmy-ui` | Run lint checks | Required before merge |
