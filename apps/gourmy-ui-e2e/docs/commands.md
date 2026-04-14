# Commands - gourmy-ui-e2e

## Nx Commands

| Command | Purpose | Notes |
| --- | --- | --- |
| `pnpm nx e2e gourmy-ui-e2e` | Run standard e2e suite | depends on `gourmy-ui:serve` |
| `pnpm nx run gourmy-ui-e2e:e2e-ci` | Run CI-oriented atomized e2e targets | includes report merge target |
| `pnpm nx lint gourmy-ui-e2e` | Run lint checks | required before merge |

## Playwright Direct Command

| Command | Purpose | Notes |
| --- | --- | --- |
| `pnpm exec playwright test --config apps/gourmy-ui-e2e/playwright.config.ts` | Run Playwright directly | run from workspace root |
