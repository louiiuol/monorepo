# Business Rules - docs-navigation

## Purpose

Provide deterministic navigation and route structure for WUI documentation pages.

## Invariants

- Sidebar navigation is sourced from generated NgDoc context.
- Route table is sourced from generated NgDoc routing.
- Unknown routes redirect to `get-started`.

## Allowed Transitions

| From | To | Conditions |
| --- | --- | --- |
| app root | `get-started` | empty path redirect |
| any route | requested docs route | route exists in NgDoc routing |
| unknown route | `get-started` | wildcard route handling |

## Edge Cases

- Missing generated files (`ng-doc/wui-docs/*`) breaks runtime wiring.
- Generated context can be stale if docs generation step fails.

## Failure Cases

| Case | Error | Expected Behavior |
| --- | --- | --- |
| Context import unresolved | compile failure | build/serve fails fast |
| Route import unresolved | compile failure | build/serve fails fast |

## Source Mapping

- Implementation: [`apps/wui-docs/src/app/app.config.ts`](../../src/app/app.config.ts)
- Generated inputs: [`ng-doc/wui-docs/context.ts`](../../../../ng-doc/wui-docs/context.ts), [`ng-doc/wui-docs/routes.ts`](../../../../ng-doc/wui-docs/routes.ts)
