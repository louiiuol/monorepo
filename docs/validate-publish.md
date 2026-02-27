# Validate Publish Command

Use this command before committing/publishing code to verify documentation, tests, and quality gates.

```bash
pnpm ws:validate:publish
```

## What It Checks

- Detects changed files from Git.
- Runs JSDoc validation on changed source files through ESLint rule `local-rules/require-complete-jsdoc`.
- Validates impacted project documentation (`apps/*/docs` or `libs/**/docs`).
- Enforces project versioning artifacts: `version.json`, `versioning.md`, and `changelog.md`.
- Auto-generates missing project docs/versioning scaffold and performs patch version bump + changelog update when possible.
- Runs test targets for impacted projects (`test`, fallback `e2e`).
- Generates a consolidated report: [`tmp/quality/validate-publish-report.md`](../tmp/quality/validate-publish-report.md).

## Options

- `--staged`: check staged files only.
- `--no-doc-autofix`: disable automatic docs generation/update.
- `--ai-fix`: enables optional AI autofix execution (requires env var below).
- `--allow-missing-test-target`: do not fail when impacted project has no `test`/`e2e` target.

## Optional AI Integrations

The script supports external tools when configured.

- `codex` is auto-detected and used by default for `--ai-fix` if installed.
- `CODEX_AUTOFIX_CMD`: optional override shell command for AI autofix.
- `CODERABBIT_REVIEW_CMD`: optional shell command used to run CodeRabbit review.
- If `CODERABBIT_REVIEW_CMD` is not set and `coderabbit` is not installed, review falls back to `codex review --uncommitted`.

Examples:

```bash
CODEX_AUTOFIX_CMD="<your-codex-cli-command>" pnpm ws:validate:publish --ai-fix
CODERABBIT_REVIEW_CMD="<your-coderabbit-cli-command>" pnpm ws:validate:publish
```

If env vars are not provided, integrations are skipped and reported.

Use `pnpm ws:setup:quality-ai` for an installation/status guide.

## Exit Code Policy

Command exits with non-zero status when blocking issues remain:

- unresolved JSDoc errors,
- unresolved project documentation errors,
- failed tests,
- missing test target (unless `--allow-missing-test-target` is used).
