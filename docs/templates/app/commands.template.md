# Commands - <app-name>

## Scripts

| Command | Purpose | When to use | Notes |
| --- | --- | --- | --- |
| `pnpm <app-key>:serve` | Start local runtime | Development | |
| `pnpm <app-key>:build` | Build artifact | CI / release checks | |
| `pnpm nx lint <project-name>` | Lint project | Before merge | |
| `pnpm nx test <project-name>` | Run tests | Before merge | |

## Operational Commands

| Command | Purpose | Preconditions |
| --- | --- | --- |
| `<command>` | <purpose> | <conditions> |

## Command Policy

- Keep only executable and verified commands.
- Include environment prerequisites for each command.
- Remove deprecated commands immediately.
