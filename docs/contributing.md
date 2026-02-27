# Contributing

## Branch and PR Expectations

- Keep changes scoped and cohesive.
- Respect existing architecture and module boundaries.
- Update tests when business behavior changes.
- Update docs when conventions or workflows change.

## Required Checks Before PR

```bash
npx nx run-many -t lint --projects=<project-list>
npx nx run-many -t test --projects=<project-list>
```

## Quality Bar

- Prioritize readability and maintainability.
- Avoid duplicated logic and hidden side effects.
- Cover branches for changed logic (`if/else`, guards, switch cases, early returns).
- Do not reduce branch coverage on touched modules.

## Linting Rules

- Root ESLint config is authoritative: [`eslint.config.mjs`](../eslint.config.mjs).
- Local custom rules are mandatory: [`eslint-local-rules.cjs`](../eslint-local-rules.cjs).
- `this` is forbidden in repository/provider object methods.

## Naming and Structure

- Follow module conventions from [`RULES.md`](../RULES.md).
- Keep file names in kebab-case.
