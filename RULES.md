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

## Code Quality

- Prioritize readability over clever code. If a block is not obvious, split it into a named helper.
- Keep files focused on one responsibility and avoid mixing unrelated concerns.
- Avoid duplicated logic: extract shared behavior into reusable functions/helpers.
- Avoid magic numbers/strings in business logic; move them to named constants.
- Remove dead code, commented-out code, and unused exports/imports.
- Public APIs (functions, services, providers, repositories, schemas) should have stable, explicit names and predictable return types.
- For non-trivial logic, add concise tests that document expected behavior.

## Testing & Coverage

- Every new or modified business rule must be covered by automated tests.
- Tests must cover happy path, edge cases, and failure path.
- Branch coverage is mandatory for changed code: cover each decision branch (`if/else`, `switch` cases, ternaries, early returns, guards).
- Do not decrease branch coverage in touched modules; keep branch coverage stable or improved.
- CI should enforce branch coverage thresholds and fail when thresholds are not met.

## Linting

- Always follow ESLint rules defined at workspace root in `eslint.config.mjs` (including custom local rules from `eslint-local-rules.cjs`).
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

## Angular

- Signal all the way, rxjs is now optional; should only be used when no other choice (advanced `event based` flows)
- Keep logic outside of dumb components (services or isolated functions - make it reusable when possible)
- When creating a new component, service, pipe or directive, always follow layout defined in `/.vscode/shared.code-snippets`

### Component

- HTML template must be integrated inline (inside Typescript file) and should never be longer than 200 lines, if needed extract in dumb component (reusable in different context as much as possible using small signals' inputs and outputs)
- Every property should be readonly
- Restrict properties visibility as needed; if var is used only inside of Typescript, then private - If used by template, then protected, - if var should be callable from other component then leave as default (public)
