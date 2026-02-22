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

assertWorkspaceLayout();

const resolvedInput = await resolveInput(rawType, rawName);
const context = buildContext(resolvedInput.type, resolvedInput.name);
ensureGenerationCanRun(context, force);

generateLibraryArtifact(context, force);
generateNgDocSkeleton(context, force);

console.log(`\n✅ WUI ${context.type} generated.`);
console.log(`📦 Artifact: ${toWorkspacePath(context.artifactFilePath)}`);
console.log(`🧪 Test: ${toWorkspacePath(context.artifactSpecFilePath)}`);
if (context.type === "component") {
  console.log(`🎨 Style: ${toWorkspacePath(context.artifactStyleFilePath)}`);
}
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

async function resolveInput(typeArg, nameArg) {
  const type = normalizeType(typeArg);
  const name = normalizeName(nameArg);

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
    return { type, name };
  }

  const rl = createInterface({ input, output });
  try {
    return {
      type: type ?? (await askType(rl)),
      name: name ?? (await askName(rl)),
    };
  } finally {
    rl.close();
  }
}

async function askType(rl) {
  console.log("\n1/2 Type to generate:");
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
    const answer = (await rl.question("2/2 Name (kebab-case): ")).trim();
    const name = normalizeName(answer);

    if (name) {
      return name;
    }

    console.log(
      "Invalid name. Use kebab-case only (example: surface-card, wui-surface-card).",
    );
  }
}

function buildContext(type, name) {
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
  const artifactStyleFilePath = resolve(
    artifactDirPath,
    `${baseName}.component.scss`,
  );

  const ngDocPageFilePath = resolve(docRootPath, "ng-doc.page.ts");
  const demoFilePath = resolve(demosRootPath, demoFileName);
  const tabsIndexFilePath = resolve(tabsRootPath, "index.md");
  const tabsSourcesFilePath = resolve(tabsRootPath, "sources.md");
  const tabsRequirementsFilePath = resolve(tabsRootPath, "requirements.md");

  const artifactSourceRelativePath = `../../${artifactFileStem}.ts`;
  const artifactStyleRelativePath = `../../${baseName}.component.scss`;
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
    artifactClassName,
    artifactDirPath,
    artifactFileStem,
    artifactFilePath,
    artifactSpecFilePath,
    categoryFilePath,
    artifactStyleFilePath,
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
    artifactStyleRelativePath,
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

  if (context.type === "component") {
    filesToCheck.push(context.artifactStyleFilePath);
  }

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

  if (context.type === "component") {
    writeFile(context.artifactStyleFilePath, buildComponentStyleTemplate(context));
  }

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
  if (context.type === "component" && context.baseName === "button") {
    return `import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
} from "@angular/core";

export type WuiButtonAppearance =
  | "basic"
  | "flat"
  | "stroked"
  | "icon"
  | "icon-stroked"
  | "fab";

@Component({
  selector: "wui-button, button[wui-button], a[wui-button]",
  standalone: true,
  host: {
    class:
      "inline-flex items-center justify-center gap-2 overflow-hidden rounded-md border border-transparent",
    "[attr.data-color]": "color()",
    "[attr.data-size]": "size()",
    "[attr.data-rounded]": "rounded()",
    "[attr.data-disabled]": "disabled()",
    "[attr.data-appearance]": "appearance()",
    "[class.w-full]": "full()",
    "[attr.type]": "type()",
  },
  template: \`<ng-content />\`,
  styleUrls: ["./button.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WuiButtonComponent {
  readonly color = input<"primary" | "accent" | "warn">("primary");
  readonly size = input<"small" | "medium" | "large">("medium");
  readonly full = input(false, { transform: booleanAttribute });
  readonly rounded = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly appearance = input<WuiButtonAppearance>("flat");
  readonly type = input<"button" | "submit" | "reset">("button");
}
`;
  }

  if (context.type === "component") {
    return `import { ChangeDetectionStrategy, Component } from "@angular/core";

@Component({
  selector: "${context.selectorTagName}",
  standalone: true,
  host: { class: "block" },
  template: \`<section class="rounded-xl border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-700">${context.selectorTagName} works.</section>\`,
  styleUrls: ["./${context.baseName}.component.scss"],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ${context.artifactClassName} {}
`;
  }

  if (context.type === "directive") {
    return `import { Directive, input } from "@angular/core";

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

function buildComponentStyleTemplate(context) {
  if (context.baseName === "button") {
    return `:host {
  --button-color: #fff;
  position: relative;

  &[data-appearance="flat"],
  &[data-appearance="fab"] {
    background-color: var(--button-background);
    color: var(--button-color);

    &:hover::before {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0.1;
      pointer-events: none;
      content: "";
      background-color: black;
    }
  }

  &[data-appearance="basic"],
  &[data-appearance="stroked"],
  &[data-appearance="icon"],
  &[data-appearance="icon-stroked"] {
    background-color: transparent;
    color: var(--button-background);

    &:hover::before {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      opacity: 0.1;
      pointer-events: none;
      content: "";
      background-color: var(--button-background);
    }
  }

  &[data-appearance="stroked"],
  &[data-appearance="icon-stroked"] {
    border: 1px solid currentColor;
  }

  &[data-color="primary"] {
    --button-background: var(--primary-color);
  }

  &[data-color="accent"] {
    --button-background: var(--accent-color);
  }

  &[data-color="warn"] {
    --button-background: var(--warn-color);
  }

  &[data-size="small"] {
    &:not([data-appearance="icon"]):not([data-appearance="icon-stroked"]):not(
        [data-appearance="fab"]
      ) {
      padding: 0.25rem 0.75rem;
      font-size: 0.875rem;
      line-height: 1.25rem;
    }

    &[data-appearance="icon"],
    &[data-appearance="icon-stroked"],
    &[data-appearance="fab"] {
      padding: 0.25rem;
    }

    &[data-rounded="true"] {
      border-radius: 0.5rem;
    }
  }

  &[data-size="medium"] {
    &:not([data-appearance="icon"]):not([data-appearance="icon-stroked"]):not(
        [data-appearance="fab"]
      ) {
      padding: 0.5rem 1rem;
    }

    &[data-appearance="icon"],
    &[data-appearance="icon-stroked"],
    &[data-appearance="fab"] {
      padding: 0.5rem;
    }

    &[data-rounded="true"] {
      border-radius: 1rem;
    }
  }

  &[data-size="large"] {
    &:not([data-appearance="icon"]):not([data-appearance="icon-stroked"]):not(
        [data-appearance="fab"]
      ) {
      padding: 0.5rem 1.25rem;
      font-size: 1.5rem;
      line-height: 2rem;
    }

    &[data-appearance="icon"],
    &[data-appearance="icon-stroked"],
    &[data-appearance="fab"] {
      padding: 0.625rem;
    }

    &[data-rounded="true"] {
      border-radius: 1rem;
    }
  }

  &[data-disabled="true"] {
    opacity: 0.5;
    pointer-events: none;
  }
}
`;
  }

  return `:host {
  display: block;
}
`;
}

function buildArtifactSpecTemplate(context) {
  if (context.type === "component" && context.baseName === "button") {
    return `import { Component } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";
import { ${context.artifactClassName} } from "./${context.artifactFileStem}";

@Component({
  imports: [${context.artifactClassName}],
  template: \`<button wui-button>Click me</button>\`,
})
class TestHostComponent {}

describe("${context.artifactClassName}", () => {
  it("renders on a button host", async () => {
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
    const buttonDemoTemplate = `
<div class="ng-demo">
  <section class="grid gap-3">
    <h3 class="m-0 text-2xl">Button demo</h3>
    <div class="flex flex-wrap gap-3">
      <button wui-button>Default</button>
      <button wui-button color="accent">Accent</button>
      <button wui-button color="warn" appearance="stroked">Warn</button>
      <button wui-button disabled>Disabled</button>
    </div>
  </section>
</div>`;

    const genericDemoTemplate = `
<div class="ng-demo">
  <section class="grid gap-3">
    <h3 class="m-0 text-2xl">${toTitleCase(context.baseName)} demo</h3>
    <${context.selectorTagName} />
  </section>
</div>`;
    const templateLiteral = JSON.stringify(
      (context.baseName === "button" ? buttonDemoTemplate : genericDemoTemplate)
        .trim(),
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

  const sourceBlocks = [
    `\`\`\`typescript group="comp" file="${context.artifactSourceRelativePath}" name="${context.artifactFileStem}.ts"`,
    "```",
  ];

  if (context.type === "component") {
    sourceBlocks.push(
      "",
      `\`\`\`scss group="comp" file="${context.artifactStyleRelativePath}" name="${context.baseName}.component.scss"`,
      "```",
    );
  }

return `---
title: Sources
route: sources
keyword: ${sourcesName}
---

${sourceBlocks.join("\n")}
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

Examples:
  pnpm ws:generate:wui component button
  pnpm ws:generate:wui directive tooltip
  pnpm ws:generate:wui pipe truncate-text
  pnpm ws:generate:wui component button --force
`);
}

function fail(message) {
  console.error(`\n❌ ${message}`);
  process.exit(1);
}
