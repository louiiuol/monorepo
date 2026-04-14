# Public API - ui/wui

## Current Export Surface

| Export Path | Type | Current state | Description |
| --- | --- | --- | --- |
| `@wui` -> `./lib/components` | barrel | empty export (`export {}`) | placeholder barrel exists |
| `@wui` -> `./lib/directives` | barrel | empty export (`export {}`) | placeholder barrel exists |
| `@wui` -> `./lib/pipes` | barrel | empty export (`export {}`) | placeholder barrel exists |
| `@wui` -> `./lib/helpers` | barrel | empty export (`export {}`) | placeholder barrel exists |
| `@wui` -> `./lib/services` | barrel | empty export (`export {}`) | placeholder barrel exists |
| `@wui` -> `./lib/constants` / `./lib/types` | module files | empty export (`export {}`) | placeholder module exists |

## Contract Notes

- Alias `@wui` resolves to [`libs/ui/wui/src/index.ts`](../src/index.ts) (configured in [`tsconfig.base.json`](../../../../tsconfig.base.json)).
- At this time, no concrete public symbol is exported from `@wui`.
- Any new public symbol must be exported in the target sub-barrel and re-exported in [`src/index.ts`](../src/index.ts).

## Source of Truth

- Barrel file: [`libs/ui/wui/src/index.ts`](../src/index.ts)
