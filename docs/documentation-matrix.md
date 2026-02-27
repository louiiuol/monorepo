# Documentation Matrix

## App

| File | Required | Purpose |
| --- | --- | --- |
| [`README.md`](../README.md) | Yes | Product scope, quick links, owner, status |
| `architecture.md` | Yes | Boundaries, modules, runtime flows |
| `commands.md` | Yes | Available scripts and operational commands |
| `business-rules/<entity>.md` | Yes | Domain rules grouped by entity |
| `version.json` | Yes | Current project semantic version source of truth |
| `versioning.md` | Yes | Versioning policy and bump workflow |
| `changelog.md` | Yes | Functional/technical change log per version |
| `runtime-config.md` | No | Env vars, feature flags, config precedence |
| `integrations.md` | No | External dependencies/contracts |
| `runbook.md` | No | Incident playbooks and troubleshooting |
| `quality.md` | No | Test strategy, quality gates, known risks |

## Lib

| File | Required | Purpose |
| --- | --- | --- |
| [`README.md`](../README.md) | Yes | Library purpose, owner, status, links |
| `architecture.md` | Yes | Internal modules and dependency boundaries |
| `public-api.md` | Yes | Stable exports and compatibility contract |
| `usage.md` | Yes | Consumer integration patterns and examples |
| `business-rules/<entity>.md` | Yes | Domain rules grouped by entity |
| `version.json` | Yes | Current project semantic version source of truth |
| `versioning.md` | Yes | Versioning policy and compatibility strategy |
| `changelog.md` | Yes | Functional/technical change log per version |
| `design-rules.md` | No | Internal design constraints/conventions |
| `quality.md` | No | Tests, lint rules, performance budget |

## Minimum Definition of Done

- Required files exist.
- Business rules are mapped to source files and tests.
- Commands (app only) are executable and up-to-date.
- Public API (lib only) reflects actual exports.
