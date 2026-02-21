# Commands

## Package Scripts

```bash
pnpm generate:module
pnpm dev
pnpm dev:ui
pnpm dev:api
pnpm prod
pnpm prod:ui
pnpm prod:api
pnpm build:ui:dev
pnpm build:api:dev
pnpm build:ui:prod
pnpm build:api:prod
```

## Nx Common Commands

```bash
npx nx show projects
npx nx graph
npx nx run-many -t lint
npx nx run-many -t test
```

## Targeted Quality Checks

Run only touched projects before merge:

```bash
npx nx run-many -t lint --projects=<project-list>
npx nx run-many -t test --projects=<project-list>
```
