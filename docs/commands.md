# Commands

## Package Scripts

```bash
pnpm ws:generate:module
pnpm ws:generate:wui
pnpm ws:generate:icon
pnpm ws:validate:publish
pnpm ws:setup:quality-ai
pnpm ws:version:bump -- --project <project-name> --type patch --message "<summary>"
pnpm ws:serve:icons-preview
pnpm grm:serve
pnpm grm-ui:serve
pnpm grm-api:serve
pnpm wui-docs:serve
pnpm grm:serve:prod
pnpm grm-ui:serve:prod
pnpm grm-api:serve:prod
pnpm grm-ui:build
pnpm grm-api:build
pnpm wui-docs:build
pnpm grm-ui:build:prod
pnpm grm-api:build:prod
pnpm wui-docs:build:prod
```

## WUI Generator

```bash
pnpm ws:generate:wui component surface-card
pnpm ws:generate:wui directive autofocus
pnpm ws:generate:wui pipe money-format
```

## Project Versioning

```bash
pnpm ws:version:bump -- --project gourmy-api --type patch --message "Update health route contract"
pnpm ws:version:bump -- --project shared-trpc --type minor --message "Add new public procedure"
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
