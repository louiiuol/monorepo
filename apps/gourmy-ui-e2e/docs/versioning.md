# Versioning - gourmy-ui-e2e

## Version Source Of Truth

- Current version is stored in [`./version.json`](./version.json).
- Use `pnpm ws:version:bump -- --project gourmy-ui-e2e --type patch --message "<summary>"` to update version and changelog together.

## Compatibility Policy

- We use semantic versioning:
  - `major`: breaking contract changes.
  - `minor`: backward-compatible feature additions.
  - `patch`: backward-compatible fixes/internal changes.

