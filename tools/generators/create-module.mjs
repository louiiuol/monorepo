#!/usr/bin/env node

import { execSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  unlinkSync,
} from "node:fs";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { emitKeypressEvents } from "node:readline";
import { stdin as input, stdout as output } from "node:process";

const AVAILABLE_LAYERS = ["shared", "api", "ui"];
const MODULE_ALIAS_KEYS = ["shared", "api", "ui", "contract", "domain"];
const root = process.cwd();
const cliArgs = process.argv.slice(2);
if (hasFlag(cliArgs, "--help") || hasFlag(cliArgs, "-h")) {
  printUsage();
  process.exit(0);
}

const layersOption = readOptionValue(cliArgs, "--layers");
const moduleNameArg = readPositionalModuleName(cliArgs);
const { moduleName, layers } = await resolveGenerationInput(
  moduleNameArg,
  layersOption,
);

runGenerator(moduleName, layers);

function run(command) {
  execSync(command, { stdio: "inherit", cwd: root });
}

function runGenerator(moduleName, layers) {
  ensureLayerDependencies(moduleName, layers);

  for (const layer of layers) {
    run(buildGeneratorCommand(moduleName, layer));
  }

  const scaffolders = {
    shared: () => scaffoldShared(moduleName),
    api: () => scaffoldApi(moduleName),
    ui: () => scaffoldUi(moduleName),
  };

  for (const layer of layers) {
    scaffolders[layer]();
  }
  for (const layer of layers) {
    addVitestTarget(moduleName, layer);
  }

  updateTsconfigAliases(moduleName);
  rewriteVitestAliasConfig();

  console.log(`\n✅ Done: module "${moduleName}" generated.`);
  console.log(`🧱 Layers: ${layers.join(", ")}`);
  console.log(
    `🧪 Run tests with: pnpm nx run-many -t test --projects=${layers.map((layer) => `${moduleName}-${layer}`).join(",")}`,
  );
}

function write(relativePath, content) {
  const absolute = resolve(root, relativePath);
  mkdirSync(resolve(absolute, ".."), { recursive: true });
  writeFileSync(absolute, content);
}

function removeIfExists(relativePath) {
  const absolute = resolve(root, relativePath);
  if (existsSync(absolute)) {
    unlinkSync(absolute);
  }
}

function scaffoldShared(name) {
  const modulePascalName = toPascalCase(name);
  const typePascalName = toTypePascalCase(name);
  scaffoldSharedContract(name, typePascalName);
  scaffoldSharedDomain(name, modulePascalName, typePascalName);
  write(
    `libs/${name}/shared/src/index.ts`,
    `export * from './lib/contract';\nexport * from './lib/domain';\n`,
  );
  removeIfExists(`libs/${name}/shared/src/lib/${name}-shared.ts`);
}

function scaffoldSharedContract(name, pascalName) {
  write(
    `libs/${name}/shared/src/lib/contract/contract.constants.ts`,
    `// Public contract constants.\n// Keep stable values that can be consumed outside this module:\n// other libs/apps, API payload versions, persisted data formats.\nexport const ${toConstantCase(name)}_VERSION = 1;\n`,
  );
  write(
    `libs/${name}/shared/src/lib/contract/${name}.types.ts`,
    `import { z } from 'zod';\n\nexport const ${pascalName}IdSchema = z.string().brand<'${pascalName}Id'>();\nexport type ${pascalName}Id = z.infer<typeof ${pascalName}IdSchema>;\n\nexport const ${pascalName}DtoSchema = z.object({\n  id: ${pascalName}IdSchema,\n});\nexport type ${pascalName}Dto = z.infer<typeof ${pascalName}DtoSchema>;\n`,
  );
  write(
    `libs/${name}/shared/src/lib/contract/${name}.types.spec.ts`,
    `import { describe, expect, it } from 'vitest';\nimport { ${pascalName}DtoSchema, type ${pascalName}Dto } from './${name}.types';\n\ndescribe('${name}-shared contract', () => {\n  it('infers dto type from zod schema', () => {\n    const dto: ${pascalName}Dto = ${pascalName}DtoSchema.parse({ id: '${name}_1' });\n    expect(dto.id).toBe('${name}_1');\n  });\n});\n`,
  );
  write(
    `libs/${name}/shared/src/lib/contract/index.ts`,
    `export * from './contract.constants';\nexport * from './${name}.types';\n`,
  );
}

function scaffoldSharedDomain(name, modulePascalName, typePascalName) {
  write(
    `libs/${name}/shared/src/lib/domain/domain.constants.ts`,
    `// Internal domain constants.\n// Keep business defaults/rules used by domain logic only, and avoid\n// exposing them as part of the public contract.\nexport const ${toConstantCase(name)}_DOMAIN_ENABLED = true;\n`,
  );
  write(
    `libs/${name}/shared/src/lib/domain/helpers/get-${name}-id.function.ts`,
    `import type { ${typePascalName}Dto, ${typePascalName}Id } from '../../contract';\n\nexport function get${modulePascalName}Id(entity: ${typePascalName}Dto): ${typePascalName}Id {\n  return entity.id;\n}\n`,
  );
  write(
    `libs/${name}/shared/src/lib/domain/helpers/is-${name}-enabled.function.ts`,
    `import { ${toConstantCase(name)}_DOMAIN_ENABLED } from '../domain.constants';\n\nexport function is${modulePascalName}Enabled(): boolean {\n  return ${toConstantCase(name)}_DOMAIN_ENABLED;\n}\n`,
  );
  write(
    `libs/${name}/shared/src/lib/domain/helpers/${name}.helpers.spec.ts`,
    `import { describe, expect, it } from 'vitest';\nimport { ${typePascalName}DtoSchema, ${typePascalName}IdSchema } from '../../contract';\nimport { get${modulePascalName}Id, is${modulePascalName}Enabled } from './index';\n\ndescribe('${name}-shared domain helpers', () => {\n  it('returns entity id', () => {\n    const entityId = ${typePascalName}IdSchema.parse('${name}_1');\n    const dto = ${typePascalName}DtoSchema.parse({ id: entityId });\n    expect(get${modulePascalName}Id(dto)).toBe(entityId);\n  });\n\n  it('exposes module enablement flag', () => {\n    expect(is${modulePascalName}Enabled()).toBe(true);\n  });\n});\n`,
  );
  write(
    `libs/${name}/shared/src/lib/domain/helpers/index.ts`,
    `export * from './get-${name}-id.function';\nexport * from './is-${name}-enabled.function';\n`,
  );
  write(
    `libs/${name}/shared/src/lib/domain/index.ts`,
    `export * from './domain.constants';\nexport * from './helpers';\n`,
  );
}

function scaffoldApi(name) {
  const pascalName = toPascalCase(name);
  const typePascalName = toTypePascalCase(name);
  write(
    `libs/${name}/api/src/lib/providers/${name}.provider.ts`,
    `import type { ${typePascalName}Dto, ${typePascalName}Id } from '@${name}/shared';\nimport { ${pascalName}Repository } from '../repositories';\n\nexport const ${pascalName}Provider = {\n  get(id: ${typePascalName}Id): ${typePascalName}Dto {\n    return ${pascalName}Repository.findById(id);\n  },\n};\n`,
  );
  write(
    `libs/${name}/api/src/lib/providers/index.ts`,
    `export * from './${name}.provider';\n`,
  );
  write(
    `libs/${name}/api/src/lib/providers/${name}.provider.spec.ts`,
    `import { afterEach, describe, expect, it, vi } from 'vitest';\nimport { ${typePascalName}DtoSchema, ${typePascalName}IdSchema } from '@${name}/shared';\nimport { ${pascalName}Provider } from './${name}.provider';\nimport { ${pascalName}Repository } from '../repositories';\n\ndescribe('${name}-api provider', () => {\n  afterEach(() => {\n    vi.restoreAllMocks();\n  });\n\n  it('delegates dto lookup to repository', () => {\n    const entityId = ${typePascalName}IdSchema.parse('${name}_1');\n    const dto = ${typePascalName}DtoSchema.parse({ id: entityId });\n    const findByIdSpy = vi\n      .spyOn(${pascalName}Repository, 'findById')\n      .mockReturnValue(dto);\n\n    expect(${pascalName}Provider.get(entityId)).toEqual(dto);\n    expect(findByIdSpy).toHaveBeenCalledWith(entityId);\n  });\n});\n`,
  );
  write(
    `libs/${name}/api/src/lib/repositories/${name}.repository.ts`,
    `import type { ${typePascalName}Dto, ${typePascalName}Id } from '@${name}/shared';\nimport { ${pascalName}Schema } from '../schemas';\n\nexport const ${pascalName}Repository = {\n  findById(id: ${typePascalName}Id): ${typePascalName}Dto {\n    return ${pascalName}Schema.toDto({ id });\n  },\n};\n`,
  );
  write(
    `libs/${name}/api/src/lib/repositories/index.ts`,
    `export * from './${name}.repository';\n`,
  );
  write(
    `libs/${name}/api/src/lib/schemas/${name}.schema.ts`,
    `import { ${typePascalName}DtoSchema, type ${typePascalName}Dto } from '@${name}/shared';\nimport type { z } from 'zod';\n\nexport const ${typePascalName}EntitySchema = ${typePascalName}DtoSchema;\nexport type ${typePascalName}Entity = z.infer<typeof ${typePascalName}EntitySchema>;\n\nexport const ${pascalName}Schema = {\n  toDto(entity: ${typePascalName}Entity): ${typePascalName}Dto {\n    return ${typePascalName}DtoSchema.parse(entity);\n  },\n  is${pascalName}(value: unknown): value is ${typePascalName}Entity {\n    return ${typePascalName}EntitySchema.safeParse(value).success;\n  },\n};\n`,
  );
  write(
    `libs/${name}/api/src/lib/schemas/index.ts`,
    `export * from './${name}.schema';\n`,
  );
  write(
    `libs/${name}/api/src/lib/repositories/${name}.repository.spec.ts`,
    `import { describe, expect, it } from 'vitest';\nimport { ${typePascalName}IdSchema } from '@${name}/shared';\nimport { ${pascalName}Repository } from './${name}.repository';\n\ndescribe('${name}-api repository', () => {\n  it('maps to dto', () => {\n    const entityId = ${typePascalName}IdSchema.parse('${name}_1');\n    expect(${pascalName}Repository.findById(entityId).id).toBe(entityId);\n  });\n});\n`,
  );
  write(
    `libs/${name}/api/src/index.ts`,
    `export * from './lib/providers';\nexport * from './lib/repositories';\nexport * from './lib/schemas';\n`,
  );
  removeIfExists(`libs/${name}/api/src/lib/${name}-api.ts`);
  removeIfExists(`libs/${name}/api/src/lib/schemas/entity-provider.schema.ts`);
  removeIfExists(`libs/${name}/api/src/lib/providers/${pascalName}Provider.ts`);
  removeIfExists(
    `libs/${name}/api/src/lib/providers/${pascalName}Provider.spec.ts`,
  );
  removeIfExists(
    `libs/${name}/api/src/lib/repositories/${pascalName}Repository.ts`,
  );
  removeIfExists(
    `libs/${name}/api/src/lib/repositories/${pascalName}Repository.spec.ts`,
  );
  removeIfExists(`libs/${name}/api/src/lib/schemas/${pascalName}Schema.ts`);
}

function scaffoldUi(name) {
  const pascalName = toPascalCase(name);
  const typePascalName = toTypePascalCase(name);
  ensureUiSpecTsconfig(name);
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui/${name}-ui.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui/${name}-ui.html`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui/${name}-ui.css`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui.service.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui.service.spec.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}.service.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}.service.spec.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/constants/ui.constants.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/constants/index.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/entities.constants.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/types/${name}-ui.types.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/types/index.ts`);
  write(
    `libs/${name}/ui/src/lib/${name}.constants.ts`,
    `export const ${toConstantCase(name)}_UI_DEFAULT_PAGE_SIZE = 20;\n`,
  );
  write(
    `libs/${name}/ui/src/lib/${name}.types.ts`,
    `import type { ${typePascalName}Dto, ${typePascalName}Id } from '@${name}/shared';\n\nexport type ${typePascalName}ViewEntity = ${typePascalName}Dto;\nexport type ${typePascalName}ViewId = ${typePascalName}Id;\n`,
  );
  write(
    `libs/${name}/ui/src/lib/services/${name}.service.ts`,
    `import { Injectable } from '@angular/core';\nimport type { ${typePascalName}ViewEntity, ${typePascalName}ViewId } from '../${name}.types';\n\n@Injectable({ providedIn: 'root' })\nexport class ${pascalName}Service {\n  toViewId(entity: ${typePascalName}ViewEntity): ${typePascalName}ViewId {\n    return entity.id;\n  }\n}\n`,
  );
  write(
    `libs/${name}/ui/src/lib/services/${name}.service.spec.ts`,
    `import { describe, expect, it } from 'vitest';\nimport { ${typePascalName}DtoSchema, ${typePascalName}IdSchema } from '@${name}/shared';\nimport { ${pascalName}Service } from './${name}.service';\n\ndescribe('${name} service', () => {\n  it('maps entity to view id', () => {\n    const service = new ${pascalName}Service();\n    const entityId = ${typePascalName}IdSchema.parse('${name}_1');\n    const dto = ${typePascalName}DtoSchema.parse({ id: entityId });\n    expect(service.toViewId(dto)).toBe(entityId);\n  });\n});\n`,
  );
  write(
    `libs/${name}/ui/src/lib/services/index.ts`,
    `export * from './${name}.service';\n`,
  );
  write(
    `libs/${name}/ui/src/lib/helpers/index.ts`,
    `// Export UI helpers here.\nexport {};\n`,
  );
  write(
    `libs/${name}/ui/src/lib/components/index.ts`,
    `// Export UI components here.\nexport {};\n`,
  );
  write(
    `libs/${name}/ui/src/lib/directives/index.ts`,
    `// Export UI directives here.\nexport {};\n`,
  );
  write(
    `libs/${name}/ui/src/lib/pipes/index.ts`,
    `// Export UI pipes here.\nexport {};\n`,
  );
  write(
    `libs/${name}/ui/src/index.ts`,
    `export * from './lib/${name}.constants';\nexport * from './lib/${name}.types';\nexport * from './lib/services';\nexport * from './lib/helpers';\nexport * from './lib/components';\nexport * from './lib/directives';\nexport * from './lib/pipes';\n`,
  );
}

function ensureUiSpecTsconfig(name) {
  const tsconfigPath = resolve(root, `libs/${name}/ui/tsconfig.json`);
  const tsconfig = JSON.parse(readFileSync(tsconfigPath, "utf-8"));
  tsconfig.references ??= [];
  if (
    !tsconfig.references.some(
      (reference) => reference?.path === "./tsconfig.spec.json",
    )
  ) {
    tsconfig.references.push({ path: "./tsconfig.spec.json" });
    writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2) + "\n");
  }

  write(
    `libs/${name}/ui/tsconfig.spec.json`,
    `{\n  "extends": "./tsconfig.json",\n  "compilerOptions": {\n    "outDir": "../../../dist/out-tsc",\n    "types": ["vitest/globals", "node"]\n  },\n  "include": ["src/**/*.spec.ts", "src/**/*.test.ts", "src/**/*.d.ts"]\n}\n`,
  );
}

function addVitestTarget(name, layer) {
  const path = resolve(root, `libs/${name}/${layer}/project.json`);
  const json = JSON.parse(readFileSync(path, "utf-8"));
  json.targets ??= {};
  json.targets.test = {
    executor: "nx:run-commands",
    options: {
      command: `vitest run --config vitest.libs.config.mts libs/${name}/${layer}`,
    },
  };
  writeFileSync(path, JSON.stringify(json, null, 2) + "\n");
}

function updateTsconfigAliases(name) {
  const tsconfigPath = resolve(root, "tsconfig.base.json");
  const tsconfig = JSON.parse(readFileSync(tsconfigPath, "utf-8"));
  tsconfig.compilerOptions ??= {};
  tsconfig.compilerOptions.paths ??= {};
  removeWorkspaceScopedModuleAliases(tsconfig.compilerOptions.paths, name);
  removeModuleLayerAliases(tsconfig.compilerOptions.paths, name);

  for (const layer of getExistingModuleLayers(name)) {
    tsconfig.compilerOptions.paths[`@${name}/${layer}`] = [
      `libs/${name}/${layer}/src/index.ts`,
    ];
  }

  writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2) + "\n");
}

function rewriteVitestAliasConfig() {
  const tsconfig = JSON.parse(
    readFileSync(resolve(root, "tsconfig.base.json"), "utf-8"),
  );
  const paths = tsconfig.compilerOptions?.paths ?? {};

  const aliasLines = Object.entries(paths)
    .filter(([key]) => key.startsWith("@"))
    .map(([key, value]) => {
      const target = Array.isArray(value) ? value[0] : value;
      return `      '${key}': resolve(rootDir, '${target}'),`;
    })
    .sort();

  const content = `import { fileURLToPath } from 'node:url';\nimport { dirname, resolve } from 'node:path';\nimport { defineConfig } from 'vitest/config';\n\nconst rootDir = dirname(fileURLToPath(import.meta.url));\n\nexport default defineConfig({\n  resolve: {\n    alias: {\n${aliasLines.join("\n")}\n    },\n  },\n  test: {\n    environment: 'node',\n  },\n});\n`;

  writeFileSync(resolve(root, "vitest.libs.config.mts"), content);
}

function toPascalCase(input) {
  return input
    .split("-")
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join("");
}

function toTypePascalCase(moduleName) {
  const modulePascalName = toPascalCase(moduleName);
  if (modulePascalName.endsWith("ies") && modulePascalName.length > 3) {
    return `${modulePascalName.slice(0, -3)}y`;
  }
  if (
    modulePascalName.endsWith("s") &&
    !modulePascalName.endsWith("ss") &&
    modulePascalName.length > 1
  ) {
    return modulePascalName.slice(0, -1);
  }
  return modulePascalName;
}

function toConstantCase(input) {
  return input.replace(/-/g, "_").toUpperCase();
}

async function resolveGenerationInput(moduleNameArg, layersOption) {
  if (moduleNameArg === undefined && layersOption === undefined) {
    if (!input.isTTY) {
      console.error("❌ Interactive mode requires a TTY.");
      printUsage();
      process.exit(1);
    }
    return promptFormInput();
  }

  const moduleName =
    moduleNameArg === undefined
      ? await readModuleNameFromPrompt()
      : validateModuleNameOrExit(moduleNameArg);
  const layers = parseLayersOption(layersOption);
  return { moduleName, layers };
}

async function readModuleNameFromPrompt() {
  if (!input.isTTY) {
    console.error("❌ Missing module name.");
    printUsage();
    process.exit(1);
  }
  const rl = createInterface({ input, output });
  try {
    return await askModuleName(rl);
  } finally {
    rl.close();
  }
}

async function promptFormInput() {
  const moduleName = await readModuleNameFromPrompt();
  const layers = await askLayersWithSelector();
  return { moduleName, layers };
}

async function askModuleName(rl) {
  while (true) {
    const answer = (
      await rl.question("1) Nom du module (kebab-case): ")
    ).trim();
    if (isModuleNameValid(answer)) {
      return answer;
    }
    output.write("⚠ Nom invalide. Exemple valide: billing-engine\n");
  }
}

async function askLayersWithSelector() {
  if (!input.isTTY) {
    return [...AVAILABLE_LAYERS];
  }

  emitKeypressEvents(input);
  const state = createLayerSelectorState();
  const wasRawMode = Boolean(input.isRaw);
  const wasPaused = input.isPaused();
  if (wasPaused) {
    input.resume();
  }
  input.setRawMode(true);
  renderLayerSelector(state);

  try {
    return await waitForLayerSelection(input, state);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "layer-selector-cancelled"
    ) {
      process.exit(130);
    }
    throw error;
  } finally {
    if (!wasRawMode) {
      input.setRawMode(false);
    }
    if (wasPaused) {
      input.pause();
    }
    output.write("\n");
  }
}

function createLayerSelectorState() {
  return {
    cursor: 0,
    selected: new Set(AVAILABLE_LAYERS),
    error: "",
  };
}

function renderLayerSelector(state) {
  const lines = [
    "🧩 2) Sous-modules a creer",
    "Espace: selectionner/deselectionner | Fleches: naviguer | Entree: valider | A: tout",
    "",
  ];
  for (let index = 0; index < AVAILABLE_LAYERS.length; index += 1) {
    const layer = AVAILABLE_LAYERS[index];
    const pointer = state.cursor === index ? ">" : " ";
    const checked = state.selected.has(layer) ? "[x]" : "[ ]";
    lines.push(`${pointer} ${checked} ${layer}`);
  }
  if (state.error) {
    lines.push("", `⚠ Erreur: ${state.error}`);
  }

  output.write("\x1Bc");
  output.write(`${lines.join("\n")}\n`);
}

function waitForLayerSelection(stream, state) {
  return new Promise((resolve, reject) => {
    const onKeypress = (_, key = {}) => {
      const result = applyLayerSelectorKey(state, key);
      if (result === "cancel") {
        stream.off("keypress", onKeypress);
        reject(new Error("layer-selector-cancelled"));
        return;
      }
      if (Array.isArray(result)) {
        stream.off("keypress", onKeypress);
        resolve(result);
        return;
      }
      renderLayerSelector(state);
    };

    stream.on("keypress", onKeypress);
  });
}

function applyLayerSelectorKey(state, key) {
  if (key.ctrl && key.name === "c") {
    return "cancel";
  }
  if (key.name === "up") {
    state.cursor =
      state.cursor === 0 ? AVAILABLE_LAYERS.length - 1 : state.cursor - 1;
    state.error = "";
    return null;
  }
  if (key.name === "down") {
    state.cursor =
      state.cursor === AVAILABLE_LAYERS.length - 1 ? 0 : state.cursor + 1;
    state.error = "";
    return null;
  }
  if (key.name === "space") {
    toggleLayer(state);
    state.error = "";
    return null;
  }
  if (key.name === "a") {
    toggleAllLayers(state);
    state.error = "";
    return null;
  }
  if (key.name === "return") {
    return finalizeLayerSelection(state);
  }
  return null;
}

function toggleLayer(state) {
  const layer = AVAILABLE_LAYERS[state.cursor];
  if (state.selected.has(layer)) {
    state.selected.delete(layer);
    return;
  }
  state.selected.add(layer);
}

function toggleAllLayers(state) {
  if (state.selected.size === AVAILABLE_LAYERS.length) {
    state.selected.clear();
    return;
  }
  state.selected = new Set(AVAILABLE_LAYERS);
}

function finalizeLayerSelection(state) {
  if (state.selected.size === 0) {
    state.error = "Selectionne au moins un sous-module.";
    return null;
  }
  return AVAILABLE_LAYERS.filter((layer) => state.selected.has(layer));
}

function validateModuleNameOrExit(moduleName) {
  const normalized = moduleName.trim();
  if (isModuleNameValid(normalized)) {
    return normalized;
  }

  console.error(`❌ Invalid module name: "${moduleName}"`);
  printUsage();
  process.exit(1);
}

function isModuleNameValid(value) {
  return /^[a-z][a-z0-9-]*$/.test(value);
}

function printUsage() {
  console.error("🧭 Usage:");
  console.error("  pnpm ws:generate:module");
  console.error("  pnpm ws:generate:module <module-name> [--layers=<list>]");
  console.error("Example: pnpm ws:generate:module billing --layers=shared,api,ui");
  console.error(`Available layers: ${AVAILABLE_LAYERS.join(", ")}`);
}

function hasFlag(args, flag) {
  return args.includes(flag);
}

function readOptionValue(args, optionName) {
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg.startsWith(`${optionName}=`)) {
      return arg.slice(optionName.length + 1);
    }
    if (arg === optionName) {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) {
        return null;
      }
      return value;
    }
  }

  return undefined;
}

function readPositionalModuleName(args) {
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--layers") {
      index += 1;
      continue;
    }
    if (arg.startsWith("--layers=")) {
      continue;
    }
    if (arg.startsWith("--")) {
      continue;
    }
    return arg.trim();
  }

  return undefined;
}

function parseLayersOption(rawOption) {
  if (rawOption === undefined) {
    return [...AVAILABLE_LAYERS];
  }

  try {
    return parseLayers(rawOption);
  } catch (error) {
    console.error(`❌ ${error.message}`);
    printUsage();
    process.exit(1);
  }
}

function parseLayers(rawLayers) {
  if (rawLayers === undefined) {
    return [...AVAILABLE_LAYERS];
  }
  if (!rawLayers) {
    throw new Error("Missing value for --layers");
  }

  const layers = Array.from(
    new Set(
      rawLayers
        .split(",")
        .map((layer) => layer.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
  if (layers.length === 0) {
    throw new Error("No layers selected.");
  }

  const invalidLayers = layers.filter(
    (layer) => !AVAILABLE_LAYERS.includes(layer),
  );
  if (invalidLayers.length > 0) {
    throw new Error(`Unknown layers: ${invalidLayers.join(", ")}`);
  }

  return layers;
}

function ensureLayerDependencies(moduleName, layers) {
  const requiresShared = layers.some((layer) => layer !== "shared");
  if (!requiresShared) {
    return;
  }

  const hasShared =
    layers.includes("shared") || hasModuleLayer(moduleName, "shared");
  if (hasShared) {
    return;
  }

  console.error('❌ The selected layers depend on "shared".');
  console.error(
    `💡 Add it to --layers or create it first: libs/${moduleName}/shared`,
  );
  process.exit(1);
}

function buildGeneratorCommand(moduleName, layer) {
  switch (layer) {
    case "shared":
      return `npx nx g @nx/js:lib libs/${moduleName}/shared --name=${moduleName}-shared --bundler=none --unitTestRunner=none --linter=eslint --minimal --tags=module:${moduleName},layer:shared,runtime:agnostic --no-interactive --skipPackageJson --skipFormat`;
    case "api":
      return `npx nx g @nx/js:lib libs/${moduleName}/api --name=${moduleName}-api --bundler=none --unitTestRunner=none --linter=eslint --minimal --tags=module:${moduleName},layer:api,runtime:server --no-interactive --skipPackageJson --skipFormat`;
    case "ui":
      return `npx nx g @nx/angular:library libs/${moduleName}/ui --name=${moduleName}-ui --importPath=@${moduleName}/ui --unitTestRunner=none --linter=eslint --skipTests --skipPackageJson --no-interactive --skipFormat --tags=module:${moduleName},layer:ui,runtime:web,framework:angular`;
    default:
      throw new Error(`Unsupported layer: ${layer}`);
  }
}

function hasModuleLayer(moduleName, layer) {
  return existsSync(resolve(root, `libs/${moduleName}/${layer}/src/index.ts`));
}

function getExistingModuleLayers(moduleName) {
  return AVAILABLE_LAYERS.filter((layer) => hasModuleLayer(moduleName, layer));
}

function removeModuleLayerAliases(paths, moduleName) {
  const moduleAliasPattern = new RegExp(
    `^@${escapeRegex(moduleName)}\\/(?:${MODULE_ALIAS_KEYS.join("|")})$`,
  );
  for (const alias of Object.keys(paths)) {
    if (moduleAliasPattern.test(alias)) {
      delete paths[alias];
    }
  }
}

function removeWorkspaceScopedModuleAliases(paths, moduleName) {
  const packageJson = JSON.parse(
    readFileSync(resolve(root, "package.json"), "utf-8"),
  );
  const workspaceName =
    typeof packageJson.name === "string" ? packageJson.name : "";
  const workspaceScope = workspaceName.startsWith("@")
    ? workspaceName.split("/")[0]
    : "";
  if (!workspaceScope) {
    return;
  }

  const moduleKeyPattern = new RegExp(
    `^${escapeRegex(workspaceScope)}\\/${escapeRegex(moduleName)}(?:[-/].*)?$`,
  );

  for (const alias of Object.keys(paths)) {
    if (moduleKeyPattern.test(alias)) {
      delete paths[alias];
    }
  }
}

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
