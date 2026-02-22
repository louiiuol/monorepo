#!/usr/bin/env node

import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { stdin as input, stdout as output } from "node:process";
import { createInterface } from "node:readline/promises";

const GENERATOR_TYPES = ["component", "directive", "pipe"];
const FOLDER_BY_TYPE = {
  component: "components",
  directive: "directives",
  pipe: "pipes",
};

const root = process.cwd();
const wuiLibraryRoot = resolve(root, "libs/ui/wui/src/lib");
const wuiDocsRoutesPath = resolve(root, "apps/wui-docs/src/app/app.routes.ts");
const wuiDocsPagesRoot = resolve(root, "apps/wui-docs/src/app/pages");

const args = process.argv.slice(2);

if (hasFlag(args, "--help") || hasFlag(args, "-h")) {
  printUsage();
  process.exit(0);
}

const force = hasFlag(args, "--force");
const positionalArgs = readPositionalArgs(args);
const rawType = readOption(args, "--type") ?? positionalArgs[0];
const rawName = readOption(args, "--name") ?? positionalArgs[1];
const rawDescription = readOption(args, "--description");

assertWorkspaceLayout();

const resolvedInput = await resolveInput(rawType, rawName, rawDescription);
const context = buildContext(
  resolvedInput.type,
  resolvedInput.name,
  resolvedInput.description,
);
ensureGenerationCanRun(context, force);

generateLibraryArtifact(context, force);
generateNgDocSkeleton(context, force);

console.log(`\n✅ WUI ${context.type} generated.`);
console.log(`📦 Artifact: ${toWorkspacePath(context.artifactFilePath)}`);
console.log(`🧪 Test: ${toWorkspacePath(context.artifactSpecFilePath)}`);
console.log(`📚 NgDoc page: ${toWorkspacePath(context.ngDocPageFilePath)}`);
console.log(`🧩 Demo: ${toWorkspacePath(context.demoFilePath)}`);
console.log(
  `🗂 Tabs: ${toWorkspacePath(context.tabsIndexFilePath)}, ${toWorkspacePath(context.tabsSourcesFilePath)}, ${toWorkspacePath(context.tabsRequirementsFilePath)}`,
);

function assertWorkspaceLayout() {
  if (!existsSync(wuiLibraryRoot)) {
    fail(`WUI library path not found: ${wuiLibraryRoot}`);
  }

  for (const type of GENERATOR_TYPES) {
    const barrelFilePath = resolve(
      wuiLibraryRoot,
      FOLDER_BY_TYPE[type],
      "index.ts",
    );

    if (!existsSync(barrelFilePath)) {
      fail(`Barrel file not found: ${toWorkspacePath(barrelFilePath)}.`);
    }
  }
}

async function resolveInput(typeArg, nameArg, descriptionArg) {
  const type = normalizeType(typeArg);
  const name = normalizeName(nameArg);
  const description = normalizeDescription(descriptionArg);

  if (typeArg && !type) {
    fail(
      `Unsupported type "${typeArg}". Supported values: ${GENERATOR_TYPES.join(", ")}.`,
    );
  }

  if (nameArg && !name) {
    fail(
      `Unsupported name "${nameArg}". Use kebab-case (example: surface-card).`,
    );
  }

  if (type && name) {
    return {
      type,
      name,
      description: description ?? buildDefaultDescription(type),
    };
  }

  const rl = createInterface({ input, output });
  try {
    const resolvedType = type ?? (await askType(rl));
    const resolvedName = name ?? (await askName(rl));
    const resolvedDescription =
      description ??
      (await askDescription(rl)) ??
      buildDefaultDescription(resolvedType);

    return {
      type: resolvedType,
      name: resolvedName,
      description: resolvedDescription,
    };
  } finally {
    rl.close();
  }
}

async function askType(rl) {
  console.log("\nType to generate:");
  for (const [index, type] of GENERATOR_TYPES.entries()) {
    console.log(`  ${index + 1}) ${type}`);
  }

  while (true) {
    const answer = (await rl.question("Select type [1-3]: ")).trim();
    const selection = Number.parseInt(answer, 10);

    if (
      !Number.isNaN(selection) &&
      selection >= 1 &&
      selection <= GENERATOR_TYPES.length
    ) {
      return GENERATOR_TYPES[selection - 1];
    }

    console.log("Invalid selection.");
  }
}

async function askName(rl) {
  while (true) {
    const answer = (await rl.question("Name (kebab-case): ")).trim();
    const name = normalizeName(answer);

    if (name) {
      return name;
    }

    console.log(
      "Invalid name. Use kebab-case only (example: surface-card, wui-surface-card).",
    );
  }
}

async function askDescription(rl) {
  const answer = await rl.question("Description (JSDoc, optionnel): ");

  return normalizeDescription(answer);
}

function buildContext(type, name, description) {
  const baseName = name.replace(/^wui-/, "");
  const typeFolderName = FOLDER_BY_TYPE[type];
  const typePascalName = toPascalCase(type);
  const categoryClassName = `${toPascalCase(type)}sCategory`;
  const entityPascalName = `Wui${toPascalCase(baseName)}`;
  const selectorTagName = `wui-${baseName}`;
  const selectorCamelName = `wui${toPascalCase(baseName)}`;
  const artifactClassName = `${entityPascalName}${typePascalName}`;
  const artifactDirPath = resolve(wuiLibraryRoot, typeFolderName, baseName);
  const artifactFileStem = `${baseName}.${type}`;
  const demoClassName = `${entityPascalName}DemoComponent`;
  const demoFileName = `demo-${baseName}.component.ts`;
  const ngDocPageConstName = `${artifactClassName}DocPage`;
  const keywordBase = `${entityPascalName}${typePascalName}`;
  const routePath = `${baseName}`;
  const playgroundName = `${entityPascalName}Playground`;
  const componentSelectors = type === "component" ? [selectorTagName] : [];
  const componentSelectorExpression = componentSelectors.join(", ");
  const playgroundSelector = componentSelectors[0] ?? selectorTagName;
  const artifactDescription = description ?? buildDefaultDescription(type);

  const docRootPath = resolve(artifactDirPath, "doc");
  const tabsRootPath = resolve(docRootPath, "tabs");
  const demosRootPath = resolve(docRootPath, "demos");

  const artifactFilePath = resolve(artifactDirPath, `${artifactFileStem}.ts`);
  const artifactSpecFilePath = resolve(
    artifactDirPath,
    `${artifactFileStem}.spec.ts`,
  );
  const categoryFilePath = resolve(
    wuiLibraryRoot,
    typeFolderName,
    "ng-doc.category.ts",
  );

  const ngDocPageFilePath = resolve(docRootPath, "ng-doc.page.ts");
  const demoFilePath = resolve(demosRootPath, demoFileName);
  const tabsIndexFilePath = resolve(tabsRootPath, "index.md");
  const tabsSourcesFilePath = resolve(tabsRootPath, "sources.md");
  const tabsRequirementsFilePath = resolve(tabsRootPath, "requirements.md");

  const artifactSourceRelativePath = `../../${artifactFileStem}.ts`;
  const artifactJSDocPath = `${toWorkspacePath(artifactFilePath)}#${artifactClassName}`;

  const legacyArtifactFilePaths = [
    resolve(wuiLibraryRoot, typeFolderName, `${baseName}.${type}.ts`),
    resolve(wuiLibraryRoot, typeFolderName, `${baseName}.${type}.spec.ts`),
    resolve(wuiLibraryRoot, typeFolderName, `wui-${baseName}.${type}.ts`),
    resolve(
      wuiLibraryRoot,
      typeFolderName,
      `wui-${baseName}.${type}.spec.ts`,
    ),
  ];

  const legacyWuiDocsPageFilePaths = [
    resolve(wuiDocsPagesRoot, `${baseName}-${type}-playground.page.ts`),
    resolve(wuiDocsPagesRoot, `wui-${baseName}-${type}-playground.page.ts`),
  ];

  return {
    type,
    baseName,
    typePascalName,
    typeFolderName,
    categoryClassName,
    entityPascalName,
    selectorTagName,
    selectorCamelName,
    componentSelectors,
    componentSelectorExpression,
    artifactDescription,
    playgroundSelector,
    artifactClassName,
    artifactDirPath,
    artifactFileStem,
    artifactFilePath,
    artifactSpecFilePath,
    categoryFilePath,
    barrelFilePath: resolve(wuiLibraryRoot, typeFolderName, "index.ts"),
    barrelExportLine: `export * from "./${baseName}/${artifactFileStem}";`,
    legacyBarrelExportLines: [
      `export * from "./${baseName}.${type}";`,
      `export * from "./wui-${baseName}.${type}";`,
    ],
    docRootPath,
    tabsRootPath,
    demosRootPath,
    ngDocPageFilePath,
    ngDocPageConstName,
    routePath,
    keywordBase,
    demoClassName,
    demoFilePath,
    tabsIndexFilePath,
    tabsSourcesFilePath,
    tabsRequirementsFilePath,
    artifactSourceRelativePath,
    artifactJSDocPath,
    playgroundName,
    legacyArtifactFilePaths,
    legacyWuiDocsPageFilePaths,
    legacyWuiDocsRoutePath: `playground/${type}/${baseName}`,
  };
}

function ensureGenerationCanRun(context, force) {
  const filesToCheck = [
    context.artifactFilePath,
    context.artifactSpecFilePath,
    context.ngDocPageFilePath,
    context.demoFilePath,
    context.tabsIndexFilePath,
    context.tabsSourcesFilePath,
    context.tabsRequirementsFilePath,
  ];

  for (const path of filesToCheck) {
    if (existsSync(path) && !force) {
      fail(
        `File already exists: ${toWorkspacePath(path)}. Use --force to overwrite.`,
      );
    }
  }

  const existingLegacyFiles = [
    ...context.legacyArtifactFilePaths,
    ...context.legacyWuiDocsPageFilePaths,
  ].filter((path) => existsSync(path));

  if (existingLegacyFiles.length > 0 && !force) {
    fail(
      `Legacy generated files exist (${existingLegacyFiles.map((path) => toWorkspacePath(path)).join(", ")}). Re-run with --force to migrate.`,
    );
  }

  if (hasRouteBlock(context.legacyWuiDocsRoutePath) && !force) {
    fail(
      `Legacy route exists in wui-docs for "${context.legacyWuiDocsRoutePath}". Re-run with --force to migrate to NgDoc pages in wui.`,
    );
  }
}

function generateLibraryArtifact(context, force) {
  cleanupLegacyFiles(context.legacyArtifactFilePaths, force);

  writeFile(context.artifactFilePath, buildArtifactTemplate(context));
  writeFile(context.artifactSpecFilePath, buildArtifactSpecTemplate(context));

  ensureBarrelExport(
    context.barrelFilePath,
    context.barrelExportLine,
    context.legacyBarrelExportLines,
  );
}

function generateNgDocSkeleton(context, force) {
  cleanupLegacyFiles(context.legacyWuiDocsPageFilePaths, force);
  cleanupLegacyRoute(context.legacyWuiDocsRoutePath, force);
  ensureNgDocCategoryFile(context);

  writeFile(context.ngDocPageFilePath, buildNgDocPageTemplate(context));
  writeFile(context.demoFilePath, buildDemoTemplate(context));
  writeFile(context.tabsIndexFilePath, buildTabsIndexTemplate(context));
  writeFile(context.tabsSourcesFilePath, buildTabsSourcesTemplate(context));
  writeFile(
    context.tabsRequirementsFilePath,
    buildTabsRequirementsTemplate(context),
  );
}

function ensureNgDocCategoryFile(context) {
  if (existsSync(context.categoryFilePath)) {
    return;
  }

  writeFile(context.categoryFilePath, buildNgDocCategoryTemplate(context));
}

function buildArtifactTemplate(context) {
  const jsDocComment = buildJsDocComment(context.artifactDescription);

  if (context.type === "component") {
    return `import { ChangeDetectionStrategy, Component } from "@angular/core";

${jsDocComment}
@Component({
  selector: "${context.componentSelectorExpression}",
  host: { class: "" },
  template: \`<ng-content />\`,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ${context.artifactClassName} {}
`;
  }

  if (context.type === "directive") {
    return `import { Directive, input } from "@angular/core";

${jsDocComment}
@Directive({
  selector: "[${context.selectorCamelName}]",
  standalone: true,
})
export class ${context.artifactClassName} {
  readonly enabled = input<boolean>(true, { alias: "${context.selectorCamelName}" });
}
`;
  }

  return `import type { PipeTransform } from "@angular/core";
import { Pipe } from "@angular/core";

${jsDocComment}
@Pipe({
  name: "${context.selectorCamelName}",
  standalone: true,
})
export class ${context.artifactClassName} implements PipeTransform {
  transform<T>(value: T): T {
    return value;
  }
}
`;
}

function buildArtifactSpecTemplate(context) {
  if (context.type === "component") {
    return `import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { ${context.artifactClassName} } from "./${context.artifactFileStem}";

describe("${context.artifactClassName}", () => {
  it("creates", async () => {
    await TestBed.configureTestingModule({
      imports: [${context.artifactClassName}],
    }).compileComponents();

    const fixture = TestBed.createComponent(${context.artifactClassName});
    fixture.detectChanges();

    expect(fixture.componentInstance).toBeTruthy();
  });
});
`;
  }

  if (context.type === "directive") {
    return `import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { ${context.artifactClassName} } from "./${context.artifactFileStem}";

@Component({
  imports: [${context.artifactClassName}],
  template: \`<button [${context.selectorCamelName}]="true">Host</button>\`,
})
class TestHostComponent {}

describe("${context.artifactClassName}", () => {
  it("renders on a host component", async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    const hostElement = fixture.nativeElement.querySelector("button");
    expect(hostElement).toBeTruthy();
  });
});
`;
  }

  return `import { describe, expect, it } from "vitest";
import { ${context.artifactClassName} } from "./${context.artifactFileStem}";

describe("${context.artifactClassName}", () => {
  it("keeps the value by default", () => {
    const pipe = new ${context.artifactClassName}();

    expect(pipe.transform("sample")).toBe("sample");
  });
});
`;
}

function buildNgDocPageTemplate(context) {
  const imports = [
    'import type { NgDocPage } from "@ng-doc/core";',
    `import ${context.categoryClassName} from "../../ng-doc.category";`,
    `import { ${context.demoClassName} } from "./demos/demo-${context.baseName}.component";`,
  ];

  if (context.type === "component") {
    imports.push(
      `import { ${context.artifactClassName} } from "../${context.artifactFileStem}";`,
    );
  }

  const lines = [
    ...imports,
    "",
    `const ${context.ngDocPageConstName}: NgDocPage = {`,
    `  title: "${toTitleCase(context.baseName)}",`,
    `  route: "${context.routePath}",`,
    `  category: ${context.categoryClassName},`,
    '  mdFile: ["./tabs/index.md", "./tabs/sources.md", "./tabs/requirements.md"],',
    `  demos: { ${context.demoClassName} },`,
  ];

  if (context.type === "component") {
    lines.push(
      "  playgrounds: {",
      `    ${context.playgroundName}: {`,
      `      target: ${context.artifactClassName},`,
      `      selectors: "${context.playgroundSelector}",`,
      '      template: "<ng-doc-selector>Preview</ng-doc-selector>",',
      "    },",
      "  },",
    );
  }

  lines.push("};", "", `export default ${context.ngDocPageConstName};`, "");

  return lines.join("\n");
}

function buildNgDocCategoryTemplate(context) {
  const categoryOrderByType = {
    components: 10,
    directives: 20,
    helpers: 30,
    pipes: 40,
    services: 50,
  };
  const categoryOrder = categoryOrderByType[context.typeFolderName];

  return `import type { NgDocCategory } from "@ng-doc/core";

const ${context.categoryClassName}: NgDocCategory = {
  title: "${toTitleCase(context.typeFolderName)}",
  order: ${categoryOrder},
};

export default ${context.categoryClassName};
`;
}

function buildDemoTemplate(context) {
  if (context.type === "component") {
    const templateLiteral = JSON.stringify(
      `
<div class="ng-demo">
  <section class="grid gap-3">
    <h3 class="m-0 text-2xl">${toTitleCase(context.baseName)} demo</h3>
    <${context.playgroundSelector}>Preview</${context.playgroundSelector}>
  </section>
</div>
`.trim(),
    );

    return `import { ChangeDetectionStrategy, Component } from "@angular/core";
import { ${context.artifactClassName} } from "../../${context.artifactFileStem}";

@Component({
  selector: "wui-${context.baseName}-demo",
  standalone: true,
  imports: [${context.artifactClassName}],
  template: ${templateLiteral},
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ${context.demoClassName} {}
`;
  }

  if (context.type === "directive") {
    const templateLiteral = JSON.stringify(
      `
<div class="ng-demo">
  <section class="grid gap-3">
    <h3 class="m-0 text-2xl">${toTitleCase(context.baseName)} directive demo</h3>
    <button [${context.selectorCamelName}]="true" class="rounded-lg border border-slate-300 px-4 py-2">Hover me</button>
  </section>
</div>
`.trim(),
    );

    return `import { ChangeDetectionStrategy, Component } from "@angular/core";
import { ${context.artifactClassName} } from "../../${context.artifactFileStem}";

@Component({
  selector: "wui-${context.baseName}-demo",
  standalone: true,
  imports: [${context.artifactClassName}],
  template: ${templateLiteral},
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ${context.demoClassName} {}
`;
  }

  const templateLiteral = JSON.stringify(
    `
<div class="ng-demo">
  <section class="grid gap-3">
    <h3 class="m-0 text-2xl">${toTitleCase(context.baseName)} pipe demo</h3>
    <p class="m-0">{{ sampleValue | ${context.selectorCamelName} }}</p>
  </section>
</div>
`.trim(),
  );

  return `import { ChangeDetectionStrategy, Component } from "@angular/core";
import { ${context.artifactClassName} } from "../../${context.artifactFileStem}";

@Component({
  selector: "wui-${context.baseName}-demo",
  standalone: true,
  imports: [${context.artifactClassName}],
  template: ${templateLiteral},
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ${context.demoClassName} {
  protected readonly sampleValue = "WUI demo value";
}
`;
}

function buildTabsIndexTemplate(context) {
  const overviewName = `${context.keywordBase}Overview`;
  const typeLabel = context.type;
  const apiLabel = `${context.artifactClassName}`;

  if (context.type === "component") {
    const selectorsList = context.componentSelectors
      .map((selector) => `- \`${selector}\``)
      .join("\n");

    return `---
title: Overview
keyword: ${overviewName}
---

> **note**
> {{ JSDoc.description("${context.artifactJSDocPath}") }}

To learn more about the technical aspect of this ${typeLabel}, check the API documentation for \
\`${apiLabel}\`.

## Demo 👀
{{ NgDocActions.demo("${context.demoClassName}") }}

## Selectors 🧩
${selectorsList}

## Playground 🕹️
{{ NgDocActions.playground("${context.playgroundName}") }}
`;
  }

  return `---
title: Overview
keyword: ${overviewName}
---

> **note**
> {{ JSDoc.description("${context.artifactJSDocPath}") }}

To learn more about the technical aspect of this ${typeLabel}, check the API documentation for \
\`${apiLabel}\`.

## Demo 👀
{{ NgDocActions.demo("${context.demoClassName}") }}
`;
}

function buildTabsSourcesTemplate(context) {
  const sourcesName = `${context.keywordBase}Sources`;

  return `---
title: Sources
route: sources
keyword: ${sourcesName}
---

\`\`\`typescript group="comp" file="${context.artifactSourceRelativePath}" name="${context.artifactFileStem}.ts"
\`\`\`
`;
}

function buildTabsRequirementsTemplate(context) {
  const requirementsName = `${context.keywordBase}Requirements`;

  const requirementsByType = {
    component:
      "This is a standalone component that needs no extra dependency. Import it directly from `@wui`.",
    directive:
      "This is a standalone directive that needs no extra dependency. Import it directly from `@wui`.",
    pipe: "This is a standalone pipe that needs no extra dependency. Import it directly from `@wui`.",
  };

  return `---
title: Requirements
route: requirements
keyword: ${requirementsName}
---

> In order to use this ${context.type} in your application, follow these steps:

### Angular setup

> **note**
> Ensure your app uses Angular standalone APIs and that the library is reachable through the workspace path alias.

### UI styles

> **note**
> WUI artifacts rely on Tailwind utility classes. Ensure Tailwind scans your app and library sources.

> **success**
> ${requirementsByType[context.type]}
`;
}

function writeFile(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

function cleanupLegacyFiles(paths, force) {
  if (!force) {
    return;
  }

  for (const path of paths) {
    if (existsSync(path)) {
      unlinkSync(path);
    }
  }
}

function hasRouteBlock(routePath) {
  if (!existsSync(wuiDocsRoutesPath)) {
    return false;
  }

  const routesContent = readFileSync(wuiDocsRoutesPath, "utf8");
  const routePattern = new RegExp(
    `  \\{\\n    path: "${escapeForRegex(routePath)}",[\\s\\S]*?\\n  \\},\\n`,
  );

  return routePattern.test(routesContent);
}

function cleanupLegacyRoute(routePath, force) {
  if (!force || !existsSync(wuiDocsRoutesPath)) {
    return;
  }

  const routesContent = readFileSync(wuiDocsRoutesPath, "utf8");
  const routePattern = new RegExp(
    `  \\{\\n    path: "${escapeForRegex(routePath)}",[\\s\\S]*?\\n  \\},\\n`,
    "g",
  );

  const updatedRoutesContent = routesContent.replace(routePattern, "");
  if (updatedRoutesContent !== routesContent) {
    writeFileSync(wuiDocsRoutesPath, updatedRoutesContent);
  }
}

function ensureBarrelExport(path, exportLine, legacyLines = []) {
  const content = readFileSync(path, "utf8");
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !legacyLines.includes(line));

  if (lines.includes(exportLine)) {
    writeFileSync(path, `${lines.join("\n")}\n`);
    return;
  }

  const updatedLines = [...lines, exportLine].sort((left, right) =>
    left.localeCompare(right),
  );
  writeFileSync(path, `${updatedLines.join("\n")}\n`);
}

function normalizeType(value) {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim().toLowerCase();
  if (GENERATOR_TYPES.includes(normalized)) {
    return normalized;
  }

  return undefined;
}

function normalizeName(value) {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim().toLowerCase().replace(/^wui-/, "");
  if (!isKebabCase(normalized)) {
    return undefined;
  }

  return normalized;
}

function normalizeDescription(value) {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim().replace(/\s+/g, " ");

  return normalized || undefined;
}

function buildDefaultDescription(type) {
  return `TODO: Add a description for this ${type}.`;
}

function buildJsDocComment(description) {
  const sanitizedDescription = description.replace(/\*\//g, "*\\/");

  return `/**
 * ${sanitizedDescription}
 */`;
}

function isKebabCase(value) {
  return /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value);
}

function toPascalCase(value) {
  return value
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function toTitleCase(value) {
  return value
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function readOption(args, optionName) {
  const inlineOptionPrefix = `${optionName}=`;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg.startsWith(inlineOptionPrefix)) {
      return arg.slice(inlineOptionPrefix.length);
    }

    if (arg !== optionName) {
      continue;
    }

    const nextArg = args[index + 1];
    if (nextArg && !nextArg.startsWith("-")) {
      return nextArg;
    }
  }

  return undefined;
}

function readPositionalArgs(args) {
  return args.filter((arg) => !arg.startsWith("-"));
}

function hasFlag(args, flagName) {
  return args.includes(flagName);
}

function escapeForRegex(value) {
  return value.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&");
}

function toWorkspacePath(path) {
  return relative(root, path);
}

function printUsage() {
  console.log(`
Usage:
  pnpm ws:generate:wui <type> <name>
  pnpm ws:generate:wui --type=<component|directive|pipe> --name=<kebab-name>
  pnpm ws:generate:wui --type=<component|directive|pipe> --name=<kebab-name> --description="..."

Examples:
  pnpm ws:generate:wui component button
  pnpm ws:generate:wui directive tooltip
  pnpm ws:generate:wui pipe truncate-text
  pnpm ws:generate:wui component button --description="Primary action button"
  pnpm ws:generate:wui directive tooltip --description="Adds hover interactions."
  pnpm ws:generate:wui component button --force
`);
}

function fail(message) {
  console.error(`\n❌ ${message}`);
  process.exit(1);
}
