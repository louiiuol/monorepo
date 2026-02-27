# Quality AI Setup (Codex + CodeRabbit)

This setup links AI tools with `pnpm ws:validate:publish`.

## 1) Codex CLI

Check installation:

```bash
codex --version
codex login status
```

If missing, install Codex CLI:

```bash
npm i -g @openai/codex
# or
brew install codex
```

Login:

```bash
codex login
```

## 2) CodeRabbit CLI

Install CodeRabbit CLI:

```bash
curl -fsSL https://cli.coderabbit.ai/install.sh | sh
```

Authenticate:

```bash
coderabbit auth login
```

## 3) Wire Commands for `ws:validate:publish`

Optional explicit env vars (the script already auto-detects `codex` by default):

```bash
export CODEX_AUTOFIX_CMD='codex exec --full-auto --sandbox workspace-write'
export CODERABBIT_REVIEW_CMD='coderabbit review'
```

You can also copy the template:

```bash
cp tools/quality/validate-publish.env.example .env.validate-publish
# then source it in your shell profile or CI job
```

## 4) Verify

```bash
pnpm ws:setup:quality-ai
pnpm ws:validate:publish --staged --ai-fix
```

## Notes

- If CodeRabbit is not available, `ws:validate:publish` falls back to `codex review --uncommitted`.
- If neither CodeRabbit nor Codex review is available, review step is marked as skipped in the report.
