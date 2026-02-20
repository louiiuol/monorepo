#!/usr/bin/env node

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync, unlinkSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const moduleName = process.argv[2]?.trim();

if (!moduleName || !/^[a-z][a-z0-9-]*$/.test(moduleName)) {
  console.error('Usage: pnpm generate:module <module-name>');
  console.error('Example: pnpm generate:module billing');
  process.exit(1);
}

const pascal = toPascalCase(moduleName);

run(
  `npx nx g @nx/js:lib libs/${moduleName}/contract --name=${moduleName}-contract --bundler=none --unitTestRunner=none --linter=eslint --minimal --tags=module:${moduleName},layer:contract,runtime:agnostic --no-interactive --skipPackageJson --skipFormat`
);
run(
  `npx nx g @nx/js:lib libs/${moduleName}/domain --name=${moduleName}-domain --bundler=none --unitTestRunner=none --linter=eslint --minimal --tags=module:${moduleName},layer:domain,runtime:agnostic --no-interactive --skipPackageJson --skipFormat`
);
run(
  `npx nx g @nx/js:lib libs/${moduleName}/api --name=${moduleName}-api --bundler=none --unitTestRunner=none --linter=eslint --minimal --tags=module:${moduleName},layer:api,runtime:server --no-interactive --skipPackageJson --skipFormat`
);
run(
  `npx nx g @nx/angular:library libs/${moduleName}/ui --name=${moduleName}-ui --importPath=@${moduleName}/ui --unitTestRunner=none --linter=eslint --skipTests --skipPackageJson --no-interactive --skipFormat --tags=module:${moduleName},layer:ui,runtime:web,framework:angular`
);

scaffoldContract(moduleName);
scaffoldDomain(moduleName);
scaffoldApi(moduleName);
scaffoldUi(moduleName, pascal);

for (const layer of ['contract', 'domain', 'api', 'ui']) {
  addVitestTarget(moduleName, layer);
}

updateTsconfigAliases(moduleName);
rewriteVitestAliasConfig();

console.log(`\nDone: module "${moduleName}" generated.`);
console.log(`Run tests with: pnpm nx run-many -t test --projects=${moduleName}-contract,${moduleName}-domain,${moduleName}-api,${moduleName}-ui`);

function run(command) {
  execSync(command, { stdio: 'inherit', cwd: root });
}

function write(relativePath, content) {
  const absolute = resolve(root, relativePath);
  mkdirSync(resolve(absolute, '..'), { recursive: true });
  writeFileSync(absolute, content);
}

function removeIfExists(relativePath) {
  const absolute = resolve(root, relativePath);
  if (existsSync(absolute)) {
    unlinkSync(absolute);
  }
}

function scaffoldContract(name) {
  write(`libs/${name}/contract/src/lib/constants/${name}.constants.ts`, `export const ${toConstantCase(name)}_VERSION = 1;\n`);
  write(`libs/${name}/contract/src/lib/constants/index.ts`, `export * from './${name}.constants';\n`);
  write(
    `libs/${name}/contract/src/lib/types/${name}.types.ts`,
    `export type ${toPascalCase(name)}Id = string;\n\nexport interface ${toPascalCase(name)}Dto {\n  id: ${toPascalCase(name)}Id;\n}\n`
  );
  write(`libs/${name}/contract/src/lib/types/index.ts`, `export * from './${name}.types';\n`);
  write(`libs/${name}/contract/src/lib/types/${name}.types.spec.ts`, `import { describe, expect, it } from 'vitest';\nimport type { ${toPascalCase(name)}Dto } from './${name}.types';\n\ndescribe('${name}-contract', () => {\n  it('exposes stable dto type', () => {\n    const dto: ${toPascalCase(name)}Dto = { id: '${name}_1' };\n    expect(dto.id).toBe('${name}_1');\n  });\n});\n`);
  write(`libs/${name}/contract/src/index.ts`, `export * from './lib/constants';\nexport * from './lib/types';\n`);
  removeIfExists(`libs/${name}/contract/src/lib/${name}-contract.ts`);
}

function scaffoldDomain(name) {
  write(`libs/${name}/domain/src/lib/constants/${name}-domain.constants.ts`, `export const ${toConstantCase(name)}_DOMAIN_ENABLED = true;\n`);
  write(`libs/${name}/domain/src/lib/constants/index.ts`, `export * from './${name}-domain.constants';\n`);
  write(
    `libs/${name}/domain/src/lib/functions/get-${name}-id.function.ts`,
    `import type { ${toPascalCase(name)}Dto } from '@${name}/contract';\n\nexport function get${toPascalCase(name)}Id(entity: ${toPascalCase(name)}Dto): string {\n  return entity.id;\n}\n`
  );
  write(
    `libs/${name}/domain/src/lib/functions/is-${name}-enabled.function.ts`,
    `import { ${toConstantCase(name)}_DOMAIN_ENABLED } from '../constants';\n\nexport function is${toPascalCase(name)}Enabled(): boolean {\n  return ${toConstantCase(name)}_DOMAIN_ENABLED;\n}\n`
  );
  write(
    `libs/${name}/domain/src/lib/functions/index.ts`,
    `export * from './get-${name}-id.function';\nexport * from './is-${name}-enabled.function';\n`
  );
  write(
    `libs/${name}/domain/src/lib/functions/${name}.functions.spec.ts`,
    `import { describe, expect, it } from 'vitest';\nimport { get${toPascalCase(name)}Id, is${toPascalCase(name)}Enabled } from './index';\n\ndescribe('${name}-domain functions', () => {\n  it('returns entity id', () => {\n    expect(get${toPascalCase(name)}Id({ id: '${name}_1' })).toBe('${name}_1');\n  });\n\n  it('exposes module enablement flag', () => {\n    expect(is${toPascalCase(name)}Enabled()).toBe(true);\n  });\n});\n`
  );
  write(`libs/${name}/domain/src/index.ts`, `export * from './lib/constants';\nexport * from './lib/functions';\n`);
  removeIfExists(`libs/${name}/domain/src/lib/${name}-domain.ts`);
  removeIfExists(`libs/${name}/domain/src/lib/functions/${name}.functions.ts`);
}

function scaffoldApi(name) {
  const pascalName = toPascalCase(name);
  write(
    `libs/${name}/api/src/lib/providers/${pascalName}Provider.ts`,
    `import type { ${pascalName}Dto } from '@${name}/contract';\nimport { ${pascalName}Repository } from '../repositories';\n\nexport const ${pascalName}Provider = {\n  to${pascalName}Dto(id: string): ${pascalName}Dto {\n    return ${pascalName}Repository.findById(id);\n  },\n};\n`
  );
  write(`libs/${name}/api/src/lib/providers/index.ts`, `export * from './${pascalName}Provider';\n`);
  write(
    `libs/${name}/api/src/lib/repositories/${pascalName}Repository.ts`,
    `import type { ${pascalName}Dto } from '@${name}/contract';\nimport { ${pascalName}Schema } from '../schemas';\n\nexport const ${pascalName}Repository = {\n  findById(id: string): ${pascalName}Dto {\n    return ${pascalName}Schema.toDto({ id });\n  },\n};\n`
  );
  write(`libs/${name}/api/src/lib/repositories/index.ts`, `export * from './${pascalName}Repository';\n`);
  write(
    `libs/${name}/api/src/lib/schemas/${pascalName}Schema.ts`,
    `import type { ${pascalName}Dto } from '@${name}/contract';\n\nexport interface ${pascalName}Entity {\n  id: string;\n}\n\nexport const ${pascalName}Schema = {\n  toDto(entity: ${pascalName}Entity): ${pascalName}Dto {\n    return { id: entity.id };\n  },\n};\n`
  );
  write(`libs/${name}/api/src/lib/schemas/index.ts`, `export * from './${pascalName}Schema';\n`);
  write(`libs/${name}/api/src/lib/repositories/${pascalName}Repository.spec.ts`, `import { describe, expect, it } from 'vitest';\nimport { ${pascalName}Repository } from './${pascalName}Repository';\n\ndescribe('${name}-api repository', () => {\n  it('maps to dto', () => {\n    expect(${pascalName}Repository.findById('${name}_1').id).toBe('${name}_1');\n  });\n});\n`);
  write(`libs/${name}/api/src/index.ts`, `export * from './lib/providers';\nexport * from './lib/repositories';\nexport * from './lib/schemas';\n`);
  removeIfExists(`libs/${name}/api/src/lib/${name}-api.ts`);
  removeIfExists(`libs/${name}/api/src/lib/schemas/entity-provider.schema.ts`);
}

function scaffoldUi(name, pascalName) {
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui/${name}-ui.ts`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui/${name}-ui.html`);
  removeIfExists(`libs/${name}/ui/src/lib/${name}-ui/${name}-ui.css`);
  write(
    `libs/${name}/ui/src/lib/${name}-ui.service.ts`,
    `import { Injectable } from '@angular/core';\nimport type { ${pascalName}Dto } from '@${name}/contract';\n\n@Injectable({ providedIn: 'root' })\nexport class ${pascalName}UiService {\n  toViewId(entity: ${pascalName}Dto): string {\n    return entity.id;\n  }\n}\n`
  );
  write(`libs/${name}/ui/src/lib/${name}-ui.service.spec.ts`, `import { describe, expect, it } from 'vitest';\nimport { ${pascalName}UiService } from './${name}-ui.service';\n\ndescribe('${name}-ui', () => {\n  it('maps entity to view id', () => {\n    const service = new ${pascalName}UiService();\n    expect(service.toViewId({ id: '${name}_1' })).toBe('${name}_1');\n  });\n});\n`);
  write(`libs/${name}/ui/src/index.ts`, `export * from './lib/${name}-ui.service';\n`);
}

function addVitestTarget(name, layer) {
  const path = resolve(root, `libs/${name}/${layer}/project.json`);
  const json = JSON.parse(readFileSync(path, 'utf-8'));
  json.targets ??= {};
  json.targets.test = {
    executor: 'nx:run-commands',
    options: {
      command: `vitest run --config vitest.libs.config.mts libs/${name}/${layer}`,
    },
  };
  writeFileSync(path, JSON.stringify(json, null, 2) + '\n');
}

function updateTsconfigAliases(name) {
  const tsconfigPath = resolve(root, 'tsconfig.base.json');
  const tsconfig = JSON.parse(readFileSync(tsconfigPath, 'utf-8'));
  tsconfig.compilerOptions ??= {};
  tsconfig.compilerOptions.paths ??= {};
  removeWorkspaceScopedModuleAliases(tsconfig.compilerOptions.paths, name);

  tsconfig.compilerOptions.paths[`@${name}/contract`] = [`libs/${name}/contract/src/index.ts`];
  tsconfig.compilerOptions.paths[`@${name}/domain`] = [`libs/${name}/domain/src/index.ts`];
  tsconfig.compilerOptions.paths[`@${name}/api`] = [`libs/${name}/api/src/index.ts`];
  tsconfig.compilerOptions.paths[`@${name}/ui`] = [`libs/${name}/ui/src/index.ts`];

  writeFileSync(tsconfigPath, JSON.stringify(tsconfig, null, 2) + '\n');
}

function rewriteVitestAliasConfig() {
  const tsconfig = JSON.parse(readFileSync(resolve(root, 'tsconfig.base.json'), 'utf-8'));
  const paths = tsconfig.compilerOptions?.paths ?? {};

  const aliasLines = Object.entries(paths)
    .filter(([key]) => key.startsWith('@'))
    .map(([key, value]) => {
      const target = Array.isArray(value) ? value[0] : value;
      return `      '${key}': resolve(rootDir, '${target}'),`;
    })
    .sort();

  const content = `import { fileURLToPath } from 'node:url';\nimport { dirname, resolve } from 'node:path';\nimport { defineConfig } from 'vitest/config';\n\nconst rootDir = dirname(fileURLToPath(import.meta.url));\n\nexport default defineConfig({\n  resolve: {\n    alias: {\n${aliasLines.join('\n')}\n    },\n  },\n  test: {\n    environment: 'node',\n  },\n});\n`;

  writeFileSync(resolve(root, 'vitest.libs.config.mts'), content);
}

function toPascalCase(input) {
  return input
    .split('-')
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join('');
}

function toConstantCase(input) {
  return input.replace(/-/g, '_').toUpperCase();
}

function removeWorkspaceScopedModuleAliases(paths, moduleName) {
  const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf-8'));
  const workspaceName = typeof packageJson.name === 'string' ? packageJson.name : '';
  const workspaceScope = workspaceName.startsWith('@') ? workspaceName.split('/')[0] : '';
  if (!workspaceScope) {
    return;
  }

  const moduleKeyPattern = new RegExp(`^${escapeRegex(workspaceScope)}\\/${escapeRegex(moduleName)}(?:[-/].*)?$`);

  for (const alias of Object.keys(paths)) {
    if (moduleKeyPattern.test(alias)) {
      delete paths[alias];
    }
  }
}

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
