# Public API - ui/icons

## Stable Exports

| Export Path | Type | Stability | Description |
| --- | --- | --- | --- |
| `@icons` -> `./lib/dynamic.icon` | component | stable | dynamic icon renderer |
| `@icons` -> `./lib/icon-categories` | constants/types | stable | icon catalog and type aliases |
| `@icons` -> `./lib/objects` | component set | stable | object-oriented icons |
| `@icons` -> `./lib/symbols` | component set | stable | symbol icons |

## API Guarantees

- `IconName` is derived from the category definition.
- Dynamic component resolution provides a fallback default icon.

## Source of Truth

- Barrel files: [`libs/ui/icons/src/index.ts`](../src/index.ts), [`libs/ui/icons/src/lib/index.ts`](../src/lib/index.ts)
