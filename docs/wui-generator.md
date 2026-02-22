# WUI Generator

Use this generator to scaffold WUI `component`, `directive`, or `pipe` artifacts.

```bash
pnpm ws:generate:wui
```

Non-interactive mode:

```bash
pnpm ws:generate:wui <type> <name>
pnpm ws:generate:wui --type=<component|directive|pipe> --name=<name>
pnpm ws:generate:wui --type=<component|directive|pipe> --name=<name> --description="..."
```

Examples:

```bash
pnpm ws:generate:wui component surface-card
pnpm ws:generate:wui directive autofocus
pnpm ws:generate:wui pipe money-format
pnpm ws:generate:wui component button --description="Primary action button"
pnpm ws:generate:wui directive autofocus --description="Adds focus behavior."
```

## Interactive Inputs

- Type (`component`, `directive`, `pipe`)
- Name (`kebab-case`)
- Description (optional), injected into generated artifact JSDoc and displayed in the overview note for `component`, `directive`, and `pipe`

## What It Generates

- Library artifact folder:
  - `libs/ui/wui/src/lib/<type>s/<name>/<name>.<type>.ts`
  - `libs/ui/wui/src/lib/<type>s/<name>/<name>.<type>.spec.ts`
- Component generation does not create a CSS/SCSS file by default.
- NgDoc architecture inside the artifact folder:
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/ng-doc.page.ts`
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/demos/demo-<name>.component.ts`
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/tabs/index.md`
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/tabs/sources.md`
  - `libs/ui/wui/src/lib/<type>s/<name>/doc/tabs/requirements.md`
- NgDoc page metadata:
  - auto-import of `../../ng-doc.category`
  - `category` field set automatically on generated page
  - component playground renders a single selector variant (instead of all selectors)
  - generated overview tab lists available selectors above the playground
- NgDoc category bootstrap (if missing):
  - `libs/ui/wui/src/lib/<type>s/ng-doc.category.ts`
- Sidebar structure:
  - no category overview page is generated
  - categories only expand to artifact child pages
  - tabs remain only for artifact pages (`<name>/doc/tabs/*`)
- Markdown titles:
  - do not add top-level `#` headings inside NgDoc markdown page/tab files, because NgDoc already renders page/tab titles
- Barrel export update in `libs/ui/wui/src/lib/<type>s/index.ts`.
- Generated file names use `<name>` only (no automatic `wui-` prefix in file names).

## Docs Placement

- Documentation skeleton is generated in `wui` (not `wui-docs`) to stay next to source code and match `ngDoc.config.ts` (`docsPath: libs/ui/wui/src`).
- `wui-docs` remains the app shell that renders NgDoc routing/content.

Use `--force` to overwrite generated files and migrate old `wui-docs` playground files/routes.
