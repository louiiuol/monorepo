# Module Generator

The workspace includes a custom generator:

```bash
pnpm ws:generate:module
```

Non-interactive mode:

```bash
pnpm ws:generate:module <module-name> --layers=shared,api,ui
```

## What It Generates

- Nx projects per selected layer.
- Standard file/folder structure.
- Base tests.
- TS path aliases in [`tsconfig.base.json`](../tsconfig.base.json).
- Vitest aliases in [`vitest.libs.config.mts`](../vitest.libs.config.mts).
- Test targets in project configs.

## UI Defaults

- Flat files: `src/lib/<module>.constants.ts`, `src/lib/<module>.types.ts`
- Index folders: `services`, `helpers`, `components`, `directives`, `pipes`
- `tsconfig.spec.json` configured and referenced

## Naming Rules Applied

- File names use module name (usually plural): `users.provider.ts`
- Behavior symbols keep module naming: `UsersProvider`, `UsersRepository`, `UsersService`
- Type symbols are singular: `UserDto`, `UserId`, `UserEntity`, `UserViewEntity`

See [`RULES.md`](../RULES.md) for full constraints.
