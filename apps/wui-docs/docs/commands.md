# Commands - wui-docs

## Workspace Scripts

| Command | Purpose | When to use |
| --- | --- | --- |
| `pnpm wui-docs:serve` | Serve docs app in development | Local docs authoring |
| `pnpm wui-docs:build` | Build docs app (development config) | Build validation |
| `pnpm wui-docs:build:prod` | Build docs app (production config) | Publish/release checks |

## Nx Commands

| Command | Purpose | Notes |
| --- | --- | --- |
| `pnpm nx serve wui-docs` | Start docs dev server | uses NgDoc dev-server executor |
| `pnpm nx build wui-docs` | Build docs app | includes NgDoc generation step |
| `pnpm nx lint wui-docs` | Run lint checks | Required before merge |
