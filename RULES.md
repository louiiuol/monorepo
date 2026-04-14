# Contributors Rules

> Code with best practices in mind 🚀

## Architecture

- Every files name should be in `kebab-case`.
- Follow existing architecture (feature modules).
- Create reusable, well named, functions and variables.

## Guidelines

- Functions should never be longer than 40 lines, and condition shouldn't be nested more than 3 times per function. Extract in reusable functions if needed.
- Aliases should only be used to import from EXTERNAL modules, not from internal module. In this case, use relative imports.
- Always prefer `type` over `interface`. Use `interface` only when needed (declaration merging or property overrides).
- Use workspace generators first to create code (modules, components, directives, pipes, icons, docs) instead of creating files manually.
- Manual generation is forbidden unless there is an explicit contrary request from the task author.
- If a need is not covered by an existing generator, create or evolve a generator first, then use it instead of bypassing the workflow.
- Documentation must be written and maintained as close as possible to the implementation it describes.
- In Markdown docs, repository paths should be rendered as clickable links.
- Every app/lib must keep project-scoped versioning artifacts under its docs folder: `version.json`, `versioning.md`, and `changelog.md`.
- Any behavior change in `apps/*` or `libs/*` must update project version + changelog (recommended command: `pnpm ws:version:bump -- --project <name> --type patch --message "<summary>"`).
- Examples: `pnpm ws:generate:module`, `pnpm ws:generate:icon`, `pnpm ws:generate:wui` (when available).

## Package Script Naming

- All package scripts must follow: `<app-name>:<action>:<optional>`.
- `app-name` is a short app/workspace key (examples: `grm-ui`, `grm-api`, `wui-docs`, `ws`).
- `action` should describe intent (`serve`, `build`, `test`, `generate`, ...).
- `optional` is used for variants (examples: `dev`, `prod`, `icons-preview`).

## Code Quality

- Prioritize readability over clever code. If a block is not obvious, split it into a named helper.
- Keep files focused on one responsibility and avoid mixing unrelated concerns.
- Avoid duplicated logic: extract shared behavior into reusable functions/helpers.
- Avoid magic numbers/strings in business logic; move them to named constants.
- Remove dead code, commented-out code, and unused exports/imports.
- Public APIs (functions, services, providers, repositories, schemas) should have stable, explicit names and predictable return types.
- For non-trivial logic, add concise tests that document expected behavior.

## JSDoc

- Every `class`, `function` (including methods), and `variable` (`const` / `let` / `var`) must have a JSDoc block placed immediately above its declaration.
- JSDoc is mandatory for both exported and non-exported symbols.
- Each JSDoc block must include:
  - a clear purpose/description (what it does and why it exists),
  - usage context (where/how to use it),
  - limits/constraints (boundaries, assumptions, side effects, performance implications).
- Function/method JSDoc must include:
  - one `@param` per parameter (expected format, allowed values/range, defaults when relevant),
  - `@returns` (returned value meaning and shape),
  - `@throws` when an error can be raised,
  - `@example` with at least one realistic usage snippet for non-trivial logic.
- Class JSDoc must include:
  - responsibility and scope,
  - lifecycle/state invariants when applicable,
  - usage notes and important limits.
- Variable JSDoc must include:
  - role/purpose in the module,
  - allowed values/units/format when relevant,
  - mutability expectations and constraints when relevant.
- Do not write empty/placeholder documentation (`TODO`, `TBD`, `coming soon`) in committed code.
- JSDoc must describe behavior, not restate the TypeScript type without added meaning.
- Any behavioral change in a touched symbol must update its JSDoc in the same commit.
- JSDoc must always be written in English (descriptions, usage notes, limits, and examples).

## Testing & Coverage

- Every new or modified business rule must be covered by automated tests.
- Tests must cover happy path, edge cases, and failure path.
- Branch coverage is mandatory for changed code: cover each decision branch (`if/else`, `switch` cases, ternaries, early returns, guards).
- Do not decrease branch coverage in touched modules; keep branch coverage stable or improved.
- CI should enforce branch coverage thresholds and fail when thresholds are not met.

## Linting

- Always follow ESLint rules defined at workspace root in [`eslint.config.mjs`](./eslint.config.mjs) (including custom local rules from [`eslint-local-rules.cjs`](./eslint-local-rules.cjs)).
- Respect module boundaries (`@nx/enforce-module-boundaries`) and dependency tags; do not bypass architecture constraints.
- In repositories/providers (plain objects), `this` is forbidden and enforced by `local-rules/no-this-in-object-methods`.
- Keep type imports consistent (`@typescript-eslint/consistent-type-imports`) and avoid lint suppressions unless documented and justified.
- Run lint for touched projects before merging (`nx run-many -t lint --projects=<project-list>` or equivalent targeted lint command).

## Module Conventions (`shared` / `api` / `ui`)

- Keep file names based on the module name (usually plural): `users.provider.ts`, `users.repository.ts`, `users.schema.ts`, `users.service.ts`, `users.types.ts`, `users.constants.ts`.
- For class/object/function names tied to module behavior, keep module naming (plural): `UsersProvider`, `UsersRepository`, `UsersSchema`, `UsersService`, `getUsersId`, `isUsersEnabled`.
- For data/type names, always use singular: `UserId`, `UserIdSchema`, `UserDto`, `UserDtoSchema`, `UserEntity`, `UserViewEntity`, `UserViewId`.
- Type naming singularization rule: if module name is plural, type names must be singular (`users` -> `User`, `categories` -> `Category`).
- In UI libraries, keep constants and types as flat files under `src/lib`: `<module>.constants.ts` and `<module>.types.ts`.
- In UI libraries, always expose placeholder indexes for `services`, `helpers`, `components`, `directives`, and `pipes`.
- In UI libraries, `src/index.ts` must export: `./lib/<module>.constants`, `./lib/<module>.types`, `./lib/services`, `./lib/helpers`, `./lib/components`, `./lib/directives`, `./lib/pipes`.
- In UI libraries, always keep `tsconfig.spec.json` and reference it in `tsconfig.json`, with `compilerOptions.types` including `vitest/globals` and `node`.
- In API providers, public read method name must be `get(...)` (not `to<Module>Dto(...)`).
- In API schemas, keep `toDto(...)` and add `is<Module>(value)` directly below it as a type guard narrowing to the singular entity type.
- Schema naming example (expected): `UsersSchema` + `UserEntitySchema` + `UserEntity` + `isUsers(value): value is UserEntity`.

## WUI NgDoc Conventions

- NgDoc source of truth for WUI is [`libs/ui/wui/src`](./libs/ui/wui/src) (configured by [`apps/wui-docs/ng-doc.config.ts`](./apps/wui-docs/ng-doc.config.ts)).
- Do not add WUI NgDoc pages in [`apps/wui-docs/src`](./apps/wui-docs/src); this app is only the shell and will not populate sidebar content from there.
- Every documented WUI artifact must keep this structure:
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/ng-doc.page.ts`
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/tabs/index.md`
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/tabs/sources.md`
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/tabs/requirements.md`
- Do not create category overview pages (`libs/ui/wui/src/lib/<type>s/doc/ng-doc.page.ts`); categories must only expand to their child artifact pages.
- Every WUI NgDoc page must set `category` and import it from `../../ng-doc.category`.
- Category files must live at `libs/ui/wui/src/lib/<type>s/ng-doc.category.ts` and use plural titles (`Components`, `Directives`, `Pipes`, etc.).
- Do not add top-level markdown headings (`# ...`) in NgDoc page/tab markdown files; page/tab titles are already rendered by NgDoc.
- Use `pnpm ws:generate:wui` to generate artifacts and docs, instead of creating NgDoc files manually.

## Angular

- Signal all the way, rxjs is now optional; should only be used when no other choice (advanced `event based` flows)
- Keep logic outside of dumb components (services or isolated functions - make it reusable when possible)
- When creating a new component, service, pipe or directive, always follow layout defined in `/.vscode/shared.code-snippets`
- Always use Tailwind utility classes first for UI styling. Plain CSS should be a last resort.
- If the same Tailwind utility groups repeat structurally, create semantic classes and compose them with `@apply`.

### Component

- HTML template must be integrated inline (inside Typescript file) and should never be longer than 200 lines, if needed extract in dumb component (reusable in different context as much as possible using small signals' inputs and outputs)
- Every property should be readonly
- Restrict properties visibility as needed; if var is used only inside of Typescript, then private - If used by template, then protected, - if var should be callable from other component then leave as default (public)
