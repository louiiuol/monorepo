import nx from "@nx/eslint-plugin";
import { createRequire } from "node:module";
import baseConfig from "../../eslint.config.mjs";

const require = createRequire(import.meta.url);

const angularRootConfig = loadAngularRootConfig();
const tsOverride = angularRootConfig.overrides?.find((override) =>
  override.files?.includes("*.ts"),
) ?? { rules: {} };
const htmlOverride = angularRootConfig.overrides?.find((override) =>
  override.files?.includes("*.html"),
) ?? { rules: {} };

const prettierPlugin = loadPrettierPlugin();
const tsRulesFromRoot = { ...(tsOverride.rules ?? {}) };
if (!prettierPlugin) {
  delete tsRulesFromRoot["prettier/prettier"];
}

export default [
  ...baseConfig,
  ...nx.configs["flat/angular"],
  ...nx.configs["flat/angular-template"],
  {
    files: ["**/*.ts"],
    ...(prettierPlugin ? { plugins: { prettier: prettierPlugin } } : {}),
    rules: {
      ...tsRulesFromRoot,
      "@angular-eslint/directive-selector": [
        "error",
        {
          type: "attribute",
          prefix: "app",
          style: "camelCase",
        },
      ],
      "@angular-eslint/component-selector": [
        "error",
        {
          type: "element",
          prefix: "app",
          style: "kebab-case",
        },
      ],
    },
  },
  {
    files: ["**/*.html"],
    rules: {
      ...(htmlOverride.rules ?? {}),
    },
  },
];

function loadAngularRootConfig() {
  try {
    return require("../../eslint.angular.json");
  } catch {
    try {
      return require("../../.eslintrc.angular.json");
    } catch {
      return { overrides: [] };
    }
  }
}

function loadPrettierPlugin() {
  try {
    return require("eslint-plugin-prettier");
  } catch {
    return null;
  }
}
