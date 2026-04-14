# Usage - ui/icons

## Access

- Alias: `@icons`
- Prerequisites: Angular standalone component support.

## Quick Start

```ts
import { IconDynamic } from "@icons";
```

## Common Patterns

| Pattern | Use case | Example |
| --- | --- | --- |
| Static icon import | fixed icon in template | import from `@icons` symbols/objects |
| Dynamic icon binding | user-driven icon selection | use `IconDynamic` with typed `IconName` |

## Limits

- `IconDynamic` only resolves names present in `ICON_COMPONENTS`.
- Fallback icon is `search` when name is unresolved.
