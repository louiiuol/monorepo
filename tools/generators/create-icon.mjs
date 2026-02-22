#!/usr/bin/env node

import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { basename, extname, resolve } from "node:path";
import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline/promises";

const root = process.cwd();
const iconsLibRoot = resolve(root, "libs/ui/icons/src/lib");
const previewOutputPath = resolve(root, "tmp/icons-preview.html");
const ICON_SVG_CLASS =
  "inline-flex shrink-0 h-full max-h-full w-full max-w-full items-center justify-center";

const args = process.argv.slice(2);

if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
  printUsage();
  process.exit(0);
}

const syncOnly = hasFlag(args, "--sync");
const servePreview = hasFlag(args, "--serve");
const previewRequested = hasFlag(args, "--preview") || servePreview;
const force = hasFlag(args, "--force");
const previewPort = readPortOption(args, "--port");

const iconNameArg = readOption(args, "--name") ?? readOption(args, "-n");
const categoryArg = readOption(args, "--category") ?? readOption(args, "-c");
const svgInlineArg = readOption(args, "--svg");
const svgFileArg = readOption(args, "--svg-file");

if (!existsSync(iconsLibRoot)) {
  fail(`Icons library was not found at ${iconsLibRoot}`);
}

const hasCreateInput = Boolean(
  iconNameArg || categoryArg || svgInlineArg || svgFileArg,
);
const createRequested = !syncOnly && (!previewRequested || hasCreateInput);

if (createRequested) {
  const createInput = await resolveCreateInput({
    iconNameArg,
    categoryArg,
    svgInlineArg,
    svgFileArg,
  });

  createIconFile({
    iconName: createInput.iconName,
    categoryName: createInput.categoryName,
    normalizedSvg: normalizeSvg(createInput.rawSvg),
    force,
  });

  console.log(
    `🎉 Created icon \"${createInput.iconName}\" in category \"${createInput.categoryName}\".`,
  );
}

const categories = syncIconsStructure();
console.log("☑ Icons structure synced.");

if (previewRequested) {
  writeIconsPreview(categories);
  console.log(`🖼 Icons preview generated: ${previewOutputPath}`);
}

if (servePreview) {
  startPreviewServer(previewPort);
}

async function resolveCreateInput({
  iconNameArg,
  categoryArg,
  svgInlineArg,
  svgFileArg,
}) {
  if (svgInlineArg && svgFileArg) {
    fail("Use either --svg or --svg-file, not both.");
  }

  const hasAllArgs = Boolean(
    iconNameArg && categoryArg && (svgInlineArg || svgFileArg),
  );
  if (hasAllArgs) {
    return {
      iconName: iconNameArg.trim(),
      categoryName: categoryArg.trim(),
      rawSvg: readSvg(svgInlineArg, svgFileArg),
    };
  }

  return promptCreateInput({
    iconNameArg,
    categoryArg,
    svgInlineArg,
    svgFileArg,
  });
}

async function promptCreateInput({
  iconNameArg,
  categoryArg,
  svgInlineArg,
  svgFileArg,
}) {
  const rl = createInterface({ input, output });

  try {
    const existingCategories = getExistingCategoryNames();

    const iconName = (
      iconNameArg ?? (await askRequired(rl, "1/3 Icon name (kebab-case): "))
    ).trim();
    validateKebabCase(iconName, "icon name");

    const categoryName = (
      categoryArg ?? (await askCategorySelection(rl, existingCategories))
    ).trim();
    validateKebabCase(categoryName, "category");

    const rawSvgInput =
      svgInlineArg ??
      svgFileArg ??
      (await askRequired(
        rl,
        "3/3 SVG input (paste inline <svg ...> OR path to .svg file): ",
      ));

    const rawSvg = readSvg(
      rawSvgInput.trim().startsWith("<svg") ? rawSvgInput : undefined,
      rawSvgInput.trim().startsWith("<svg") ? undefined : rawSvgInput.trim(),
    );

    return {
      iconName,
      categoryName,
      rawSvg,
    };
  } finally {
    rl.close();
  }
}

async function askCategorySelection(rl, existingCategories) {
  if (existingCategories.length === 0) {
    return askRequired(rl, "2/3 Category (kebab-case): ");
  }

  console.log("\n📂 2/3 Select category:");
  for (const [index, category] of existingCategories.entries()) {
    console.log(`  ${index + 1}) 📁 ${category}`);
  }

  const createNewOption = existingCategories.length + 1;
  console.log(`  ${createNewOption}) ➕ Create new category`);

  while (true) {
    const selection = (
      await rl.question(`Category number [1-${createNewOption}]: `)
    ).trim();
    const selectedIndex = Number.parseInt(selection, 10);

    if (
      !Number.isNaN(selectedIndex) &&
      selectedIndex >= 1 &&
      selectedIndex <= createNewOption
    ) {
      if (selectedIndex === createNewOption) {
        const newCategory = await askRequired(
          rl,
          "New category name (kebab-case): ",
        );
        validateKebabCase(newCategory, "category");
        return newCategory;
      }

      return existingCategories[selectedIndex - 1];
    }

    console.log(
      `⚠ Invalid selection. Enter a number between 1 and ${createNewOption}.`,
    );
  }
}

async function askRequired(rl, question) {
  const answer = (await rl.question(question)).trim();
  if (!answer) {
    fail("A required value is missing.");
  }
  return answer;
}

function createIconFile({ iconName, categoryName, normalizedSvg, force }) {
  validateKebabCase(iconName, "icon name");
  validateKebabCase(categoryName, "category");

  const categoryDir = resolve(iconsLibRoot, categoryName);
  const iconFilePath = resolve(categoryDir, `${iconName}.icon.ts`);

  mkdirSync(categoryDir, { recursive: true });

  if (existsSync(iconFilePath) && !force) {
    fail(`Icon already exists at ${iconFilePath}. Use --force to overwrite.`);
  }

  const className = `Icon${toPascalCase(iconName)}`;
  const selector = `icon-${iconName}`;
  const svgForTemplate = indentLines(normalizedSvg, 4);
  const templateBlock = ["  template: `", svgForTemplate, "  `,"].join("\n");

  const content = `import { ChangeDetectionStrategy, Component, input } from "@angular/core";

const DEFAULT_ICON_SIZE = 20;

@Component({
  selector: "${selector}",
${templateBlock}
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ${className} {
  readonly size = input<number>(DEFAULT_ICON_SIZE);
}
`;

  writeFileSync(iconFilePath, content);
}

function syncIconsStructure() {
  const categories = getCategories();

  for (const category of categories) {
    writeCategoryIndex(category);
  }

  writeIconCategories(categories);
  writeDynamicIcon(categories);
  writeLibIndex(categories);

  return categories;
}

function getExistingCategoryNames() {
  return readdirSync(iconsLibRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function getCategories() {
  return getExistingCategoryNames()
    .map((categoryName) => {
      const categoryDir = resolve(iconsLibRoot, categoryName);
      const icons = readdirSync(categoryDir, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name)
        .filter((name) => name.endsWith(".icon.ts"))
        .map((name) => basename(name, extname(name)))
        .map((name) => basename(name, ".icon"))
        .sort();

      return {
        id: categoryName,
        label: toTitleCase(categoryName),
        icons,
      };
    })
    .filter((category) => category.icons.length > 0);
}

function writeCategoryIndex(category) {
  const indexPath = resolve(iconsLibRoot, category.id, "index.ts");
  const exportsBlock = category.icons
    .map((icon) => `export * from \"./${icon}.icon\";`)
    .join("\n");
  writeFileSync(indexPath, `${exportsBlock}\n`);
}

function writeIconCategories(categories) {
  const categoriesLiteral = categories
    .map((category) => {
      const icons = category.icons.map((icon) => `\"${icon}\"`).join(", ");
      return `  {
    id: \"${category.id}\",
    label: \"${category.label}\",
    icons: [${icons}],
  },`;
    })
    .join("\n");

  const content = `export const ICON_CATEGORIES = [
${categoriesLiteral}
] as const;

export type IconCategoryId = (typeof ICON_CATEGORIES)[number][\"id\"];
export type IconName = (typeof ICON_CATEGORIES)[number][\"icons\"][number];
`;

  writeFileSync(resolve(iconsLibRoot, "icon-categories.ts"), content);
}

function writeDynamicIcon(categories) {
  const allIcons = categories.flatMap((category) =>
    category.icons.map((icon) => ({
      name: icon,
      className: `Icon${toPascalCase(icon)}`,
    })),
  );

  if (allIcons.length === 0) {
    fail("No icons found to generate dynamic component.");
  }

  const importsByCategory = categories
    .map((category) => {
      const classNames = category.icons
        .map((icon) => `Icon${toPascalCase(icon)}`)
        .join(", ");
      return `import { ${classNames} } from \"./${category.id}\";`;
    })
    .join("\n");

  const componentEntries = allIcons
    .map((icon) => `  ${icon.name}: ${icon.className},`)
    .join("\n");

  const defaultIcon =
    allIcons.find((icon) => icon.name === "search")?.name ?? allIcons[0].name;
  const content = `import { NgComponentOutlet } from \"@angular/common\";
import { ChangeDetectionStrategy, Component, type Type, computed, input } from \"@angular/core\";
import { type IconName } from \"./icon-categories\";
${importsByCategory}

const DEFAULT_ICON_SIZE = 20;
const DEFAULT_ICON_NAME: IconName = \"${defaultIcon}\";
const ICON_COMPONENTS: Record<IconName, Type<unknown>> = {
${componentEntries}
};

@Component({
  selector: \"icon-dynamic\",
  imports: [NgComponentOutlet],
  template: \`
    <ng-container
      [ngComponentOutlet]=\"component()\"
      [ngComponentOutletInputs]=\"outletInputs()\"
    />
  \`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconDynamic {
  readonly name = input<IconName>(DEFAULT_ICON_NAME);

  readonly size = input<number>(DEFAULT_ICON_SIZE);

  readonly component = computed(
    () => ICON_COMPONENTS[this.name()] ?? ICON_COMPONENTS[DEFAULT_ICON_NAME],
  );

  readonly outletInputs = computed(() => ({ size: this.size() }));
}
`;

  writeFileSync(resolve(iconsLibRoot, "dynamic.icon.ts"), content);
}

function writeLibIndex(categories) {
  const categoryExports = categories
    .map((category) => `export * from \"./${category.id}\";`)
    .join("\n");

  const content = `export * from \"./dynamic.icon\";
export * from \"./icon-categories\";
${categoryExports}
`;

  writeFileSync(resolve(iconsLibRoot, "index.ts"), content);
  writeFileSync(
    resolve(root, "libs/ui/icons/src/index.ts"),
    `export * from \"./lib\";\n`,
  );
}

function writeIconsPreview(categories) {
  const sections = categories
    .map((category) => {
      const cards = category.icons
        .map((iconName) => {
          const selector = `icon-${iconName}`;
          const svg = loadIconSvg(category.id, iconName);

          return `
            <article class=\"icon-card\">
              <div class=\"icon-card-preview\">${svg}</div>
              <p class=\"icon-card-name\">${iconName}</p>
              <code>${selector}</code>
              <code>&lt;icon-dynamic name=\"${iconName}\" /&gt;</code>
            </article>
          `;
        })
        .join("\n");

      return `
        <section class=\"category\">
          <h2>${category.label}</h2>
          <div class=\"icon-grid\">${cards}</div>
        </section>
      `;
    })
    .join("\n");

  const html = `<!doctype html>
<html lang=\"en\">
  <head>
    <meta charset=\"utf-8\" />
    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />
    <title>Icons Preview</title>
    <style>
      :root {
        color-scheme: light;
        font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif;
      }
      body {
        margin: 0;
        background: #f8fafc;
        color: #0f172a;
      }
      main {
        max-width: 1200px;
        margin: 0 auto;
        padding: 2rem;
      }
      h1 {
        margin: 0 0 0.5rem;
        font-size: 1.75rem;
      }
      p {
        margin: 0 0 1.5rem;
        color: #334155;
      }
      .category {
        margin-bottom: 2rem;
      }
      .category h2 {
        margin: 0 0 1rem;
        font-size: 1.125rem;
      }
      .icon-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        gap: 0.75rem;
      }
      .icon-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 0.75rem;
        padding: 0.75rem;
        display: grid;
        gap: 0.4rem;
      }
      .icon-card-preview {
        width: 100%;
        min-height: 56px;
        display: grid;
        place-items: center;
        color: #0f172a;
        border: 1px dashed #cbd5e1;
        border-radius: 0.5rem;
        background: #f8fafc;
      }
      .icon-card-name {
        margin: 0;
        font-weight: 600;
      }
      code {
        display: block;
        background: #f1f5f9;
        border-radius: 0.4rem;
        padding: 0.25rem 0.4rem;
        font-size: 0.75rem;
        color: #0f172a;
      }
      svg {
        width: 24px;
        height: 24px;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Icons Preview</h1>
      <p>Total icons: ${categories.reduce((sum, category) => sum + category.icons.length, 0)}</p>
      ${sections}
    </main>
  </body>
</html>
`;

  mkdirSync(resolve(previewOutputPath, ".."), { recursive: true });
  writeFileSync(previewOutputPath, html);
}

function loadIconSvg(categoryName, iconName) {
  const iconPath = resolve(iconsLibRoot, categoryName, `${iconName}.icon.ts`);
  if (!existsSync(iconPath)) {
    return "<span>missing</span>";
  }

  const fileContent = readFileSync(iconPath, "utf8");
  const templateMatch = fileContent.match(/template:\s*`([\s\S]*?)`/);
  if (!templateMatch) {
    return "<span>invalid</span>";
  }

  const svgMatch = templateMatch[1].match(/<svg[\s\S]*?<\/svg>/);
  if (!svgMatch) {
    return "<span>invalid</span>";
  }

  return svgMatch[0]
    .replace(/\[attr\.width\]=\"size\(\)\"/g, 'width="24"')
    .replace(/\[attr\.height\]=\"size\(\)\"/g, 'height="24"');
}

function readSvg(svgInput, svgFile) {
  if (svgInput && svgFile) {
    fail("Use either --svg or --svg-file, not both.");
  }

  if (svgFile) {
    const absolute = resolve(root, svgFile);
    if (!existsSync(absolute)) {
      fail(`SVG file not found: ${absolute}`);
    }
    return readFileSync(absolute, "utf8");
  }

  if (svgInput) {
    return svgInput;
  }

  fail(
    "Missing SVG input. Use --svg '<svg ...>' or --svg-file path/to/icon.svg.",
  );
}

function normalizeSvg(rawSvg) {
  let svg = rawSvg
    .replace(/^\uFEFF/, "")
    .replace(/<\?xml[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .trim();

  if (!/^<svg\b/i.test(svg)) {
    fail("SVG input must start with <svg ...>.");
  }

  const openingTagMatch = svg.match(/<svg\b[^>]*>/i);
  if (!openingTagMatch) {
    fail("Invalid SVG opening tag.");
  }

  let openingTag = openingTagMatch[0];
  openingTag = ensureBoundSize(openingTag, "width");
  openingTag = ensureBoundSize(openingTag, "height");
  openingTag = ensureIconSvgClass(openingTag);

  if (!/\saria-hidden=/.test(openingTag)) {
    openingTag = openingTag.replace(">", ' aria-hidden="true">');
  }

  svg = svg.replace(openingTagMatch[0], openingTag);

  return svg;
}

function ensureBoundSize(openingTag, attr) {
  const boundAttrRegex = new RegExp(`\\[attr\\.${attr}\\]=`);
  const nativeAttrRegex = new RegExp(`\\s${attr}=(\"[^\"]*\"|'[^']*')`, "i");

  if (boundAttrRegex.test(openingTag)) {
    return openingTag;
  }

  if (nativeAttrRegex.test(openingTag)) {
    return openingTag.replace(nativeAttrRegex, ` [attr.${attr}]="size()"`);
  }

  return openingTag.replace("<svg", `<svg [attr.${attr}]="size()"`);
}

function ensureIconSvgClass(openingTag) {
  const cleanedOpeningTag = openingTag
    .replace(/\sclass=(\"[^\"]*\"|'[^']*')/gi, "")
    .replace(/\s\[class\]=(\"[^\"]*\"|'[^']*')/gi, "")
    .replace(/\s\[ngClass\]=(\"[^\"]*\"|'[^']*')/gi, "")
    .replace(/\s\[attr\.class\]=(\"[^\"]*\"|'[^']*')/gi, "");

  return cleanedOpeningTag.replace("<svg", `<svg class="${ICON_SVG_CLASS}"`);
}

function indentLines(value, spaces) {
  const indent = " ".repeat(spaces);
  return value
    .split("\n")
    .map((line) => `${indent}${line}`)
    .join("\n");
}

function toPascalCase(input) {
  return input
    .split("-")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join("");
}

function toTitleCase(input) {
  return input
    .split("-")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ");
}

function validateKebabCase(value, label) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    fail(`Invalid ${label} \"${value}\". Use kebab-case only.`);
  }
}

function printUsage() {
  console.log(`🧭 Usage:
  pnpm ws:generate:icon
  pnpm ws:generate:icon --name=<icon-name> --category=<category> --svg='<svg ...>'
  pnpm ws:generate:icon --name=<icon-name> --category=<category> --svg-file=path/to/icon.svg
  pnpm ws:generate:icon --sync
  pnpm ws:generate:icon --preview
  pnpm ws:generate:icon --serve [--port=4302]

Interactive prompts (default):
  1) name
  2) category (existing or new)
  3) svg (inline or file path)

Options:
  --name, -n       Icon name in kebab-case
  --category, -c   Category folder in kebab-case
  --svg            SVG content as string
  --svg-file       Path to SVG file
  --force          Overwrite icon file if it exists
  --sync           Regenerate indexes/categories/dynamic component only
  --preview        Generate HTML preview for all icons
  --serve          Start a local server for icon preview
  --port           Port for --serve (default: 4302)
  --help, -h       Show this help
`);
}

function hasFlag(cliArgs, flag) {
  return cliArgs.includes(flag);
}

function readOption(cliArgs, optionName) {
  const prefixed = `${optionName}=`;
  const exact = cliArgs.find((arg) => arg.startsWith(prefixed));
  if (exact) {
    return exact.slice(prefixed.length);
  }

  const index = cliArgs.indexOf(optionName);
  if (index >= 0 && cliArgs[index + 1] && !cliArgs[index + 1].startsWith("-")) {
    return cliArgs[index + 1];
  }

  return undefined;
}

function readPortOption(cliArgs, optionName) {
  const rawPort = readOption(cliArgs, optionName);
  if (!rawPort) {
    return 4302;
  }

  const parsedPort = Number.parseInt(rawPort, 10);
  if (Number.isNaN(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
    fail(`Invalid port "${rawPort}".`);
  }

  return parsedPort;
}

function startPreviewServer(port) {
  const previewHtml = readFileSync(previewOutputPath, "utf8");

  const server = createServer((req, res) => {
    if (req.url === "/" || req.url === "/icons-preview.html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(previewHtml);
      return;
    }

    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  });

  server.listen(port, () => {
    console.log(`🌐 Icons preview available at http://localhost:${port}`);
    console.log("🛑 Press Ctrl+C to stop preview server.");
  });
}

function fail(message) {
  console.error(`❌ Error: ${message}`);
  process.exit(1);
}
