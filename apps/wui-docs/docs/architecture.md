# Architecture - wui-docs

## Context

- Primary users: developers consuming WUI components/docs.
- Main entrypoint: [`apps/wui-docs/src/main.ts`](../src/main.ts).
- Upstream dependencies: `@ng-doc/app`, generated `ng-doc/wui-docs/*` context/routes.
- Downstream consumers: browser users and static docs hosting.

## Module Boundaries

| Module | Responsibility | Depends on | Notes |
| --- | --- | --- | --- |
| app shell | navbar, sidebar, root layout | Angular + NgDoc components | visual shell only |
| app config | router, ng-doc providers, search engine | `ng-doc/wui-docs/context`, `ng-doc/wui-docs/routes` | central runtime wiring |
| ng-doc generated assets | navigation/search index content | NgDoc build step | generated files in [`ng-doc/wui-docs`](../../../ng-doc/wui-docs) |

## Runtime Flow

1. Angular app boots with NgDoc providers.
2. Router loads generated NgDoc routes.
3. Navigation context drives sidebar tree.
4. Markdown/API pages are rendered in app shell.

## Data Boundaries

- Input contracts: generated route/context modules.
- Output contracts: static docs pages and API reference routes.
- Persistence/cache: static assets generated at build time.

## Source Mapping

- Main code paths: [`apps/wui-docs/src/app/app.ts`](../src/app/app.ts), [`apps/wui-docs/src/app/app.config.ts`](../src/app/app.config.ts)
- Generated inputs: [`ng-doc/wui-docs/context.ts`](../../../ng-doc/wui-docs/context.ts), [`ng-doc/wui-docs/routes.ts`](../../../ng-doc/wui-docs/routes.ts)
