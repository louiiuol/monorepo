# Architecture - ui/wui

## Context

- Main consumers: Angular applications in this workspace.
- Responsibility boundary: `@wui` entrypoint + NgDoc source for `wui-docs`.
- Dependencies allowed: Angular UI/runtime dependencies.
- Dependencies forbidden: app-specific runtime concerns.

## Internal Modules

| Module | Responsibility | Public/Private | Depends on |
| --- | --- | --- | --- |
| [`src/index.ts`](../src/index.ts) | top-level barrel (`@wui`) | public | sub-barrels |
| `src/lib/components|directives|pipes|helpers|services` | sub-barrels currently exporting nothing (`export {}`) | public | TypeScript |
| [`src/lib/constants.ts`](../src/lib/constants.ts), [`src/lib/types.ts`](../src/lib/types.ts) | placeholder modules (`export {}`) | public | TypeScript |
| `src/docs/**` | NgDoc markdown/page sources | private-to-doc-build | `@ng-doc/builder` |

## Data & Control Flow

1. TypeScript resolves `@wui` to [`libs/ui/wui/src/index.ts`](../src/index.ts).
2. [`src/index.ts`](../src/index.ts) re-exports sub-barrels/modules from `src/lib/**`.
3. Current sub-barrels are placeholders (`export {}`), so no concrete symbol is exposed yet.
4. NgDoc builder reads [`libs/ui/wui/src`](../src) ([`apps/wui-docs/ng-doc.config.ts`](../../../../apps/wui-docs/ng-doc.config.ts)) and builds docs routes/content.

## Constraints

- Public entrypoint is `@wui` only.
- Runtime/API behavior cannot be documented as stable until concrete exports exist.
- NgDoc source of truth is [`libs/ui/wui/src`](../src).

## Source Mapping

- Main code paths: [`libs/ui/wui/src/index.ts`](../src/index.ts), `libs/ui/wui/src/lib/*`
- Main docs paths: `libs/ui/wui/src/docs/**`
