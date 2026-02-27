# Workspace Structure

## Layout

```text
apps/
  gourmy-ui
  gourmy-api
  gourmy-ui-e2e
libs/
  shared/
    trpc/
  users/
    shared/
    api/
    ui/
tools/
  generators/
```

## Responsibility Split

- `apps/*`: runnable applications.
- `libs/shared/*`: technical shared building blocks.
- `libs/<domain>/shared`: domain contract + domain helpers.
- `libs/<domain>/api`: provider/repository/schema layer.
- `libs/<domain>/ui`: UI-oriented layer (service, helpers, components, directives, pipes).

## Dependency Direction

- Respect Nx boundaries and project tags from [`eslint.config.mjs`](../eslint.config.mjs).
- Keep imports relative inside a module.
- Use aliases for cross-module imports only.
