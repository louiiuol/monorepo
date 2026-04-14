# Architecture - ui/icons

## Context

- Main consumers: Angular UI applications and docs app.
- Responsibility boundary: icon components, icon catalog, dynamic icon host.
- Dependencies allowed: Angular core/common.

## Internal Modules

| Module | Responsibility | Public/Private | Depends on |
| --- | --- | --- | --- |
| `icon-categories.ts` | icon taxonomy and typed names | public | local icon lists |
| `dynamic.icon.ts` | runtime icon selection component | public | icon catalog + concrete icons |
| `objects/*` / `symbols/*` | concrete icon components | public | Angular component runtime |

## Data & Control Flow

1. Consumer chooses `IconName`.
2. `IconDynamic` maps name to component with fallback.
3. Selected icon renders through `NgComponentOutlet` with `size` input.

## Constraints

- `IconName` must stay aligned with `ICON_CATEGORIES` and `ICON_COMPONENTS` map.
- Unknown icon names must safely fallback to default icon.

## Source Mapping

- Main code paths: [`libs/ui/icons/src/lib/icon-categories.ts`](../src/lib/icon-categories.ts), [`libs/ui/icons/src/lib/dynamic.icon.ts`](../src/lib/dynamic.icon.ts)
- Main exports: [`libs/ui/icons/src/index.ts`](../src/index.ts)
