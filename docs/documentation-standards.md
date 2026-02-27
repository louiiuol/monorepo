# Documentation Standards (Apps & Libs)

This standard defines how to document `apps` and `libs` separately, with predictable structure and ownership.

## Scope

- `apps`: executable products (frontend, backend, docs app, workers, e2e app wrappers).
- `libs`: reusable packages consumed by apps and/or other libs.

## Folder Convention

- App docs path: `apps/<app-name>/docs/...`
- Lib docs path: `libs/<lib-relative-path>/docs/...`
- `<lib-relative-path>` mirrors workspace path under [`libs/`](../libs).

Examples:

- [`apps/gourmy-ui`](../apps/gourmy-ui) -> [`apps/gourmy-ui/docs/`](../apps/gourmy-ui/docs)
- [`libs/ui/wui`](../libs/ui/wui) -> [`libs/ui/wui/docs/`](../libs/ui/wui/docs)
- [`libs/shared/trpc`](../libs/shared/trpc) -> [`libs/shared/trpc/docs/`](../libs/shared/trpc/docs)

## Required Files By Type

- App required files:
  - [`README.md`](../README.md)
  - `architecture.md`
  - `commands.md`
  - `versioning.md`
  - `version.json`
  - `changelog.md`
  - `business-rules/` (one file per entity)
- Lib required files:
  - [`README.md`](../README.md)
  - `architecture.md`
  - `public-api.md`
  - `usage.md`
  - `versioning.md`
  - `version.json`
  - `changelog.md`
  - `business-rules/` (one file per entity)

Optional files are defined in [`docs/documentation-matrix.md`](./documentation-matrix.md).

## Writing Rules

- Keep docs factual and testable (avoid vague statements).
- Do not invent behavior/API/contracts: every factual claim must be verifiable in current code.
- Every rule must be mapped to a concrete location in code/tests.
- Documentation must be written as close as possible to the implementation it describes.
- When referencing concrete repository paths in Markdown, use clickable links.
- Prefer short sections and stable headings over long narratives.
- Version behavioral changes in `changelog.md`.
- Keep semantic version in `version.json` and bump it with `pnpm ws:version:bump -- --project <name> --type patch --message "<summary>"`.
- Keep architecture docs technology-agnostic first, then implementation details.
- If implementation is empty/not present yet, state it explicitly (for example: "Not implemented yet") instead of speculating.

## Business Rules Conventions

- One entity per file: `business-rules/<entity-name>.md`
- Mandatory sections per entity:
  - Purpose
  - Invariants
  - Allowed transitions
  - Edge cases
  - Failure cases
  - Source mapping (code + tests)
- If a business-rules file includes a `Produced Outputs` section, add a TypeScript schema for outputs:
  - either directly in the table `Format` column (with type/interface name),
  - or in a code block immediately below the table.

## Ownership & Freshness

- Each doc must declare an owner at the top.
- Any behavior change in code must update corresponding docs in same PR.
- Missing doc update for changed business logic should block merge.
