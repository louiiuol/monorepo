import nx from '@nx/eslint-plugin';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const localRules = require('./eslint-local-rules.cjs');

export default [
  ...nx.configs['flat/base'],
  ...nx.configs['flat/typescript'],
  ...nx.configs['flat/javascript'],
  {
    ignores: ['**/dist', '**/out-tsc'],
  },
  {
    files: ['**/*.ts', '**/*.tsx', '**/*.js', '**/*.jsx'],
    plugins: {
      'local-rules': {
        rules: localRules,
      },
    },
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          enforceBuildableLibDependency: true,
          allow: ['^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$'],
          depConstraints: [
            {
              sourceTag: 'layer:shared',
              onlyDependOnLibsWithTags: ['layer:shared'],
            },
            {
              sourceTag: 'layer:contract',
              onlyDependOnLibsWithTags: ['layer:contract'],
            },
            {
              sourceTag: 'layer:domain',
              onlyDependOnLibsWithTags: ['layer:contract', 'layer:domain'],
            },
            {
              sourceTag: 'layer:api',
              onlyDependOnLibsWithTags: ['layer:contract', 'layer:domain', 'layer:shared', 'layer:api'],
            },
            {
              sourceTag: 'layer:ui',
              onlyDependOnLibsWithTags: ['layer:contract', 'layer:domain', 'layer:shared', 'layer:ui'],
            },
            {
              sourceTag: 'runtime:agnostic',
              onlyDependOnLibsWithTags: ['runtime:agnostic'],
            },
            {
              sourceTag: 'runtime:server',
              onlyDependOnLibsWithTags: ['runtime:agnostic', 'runtime:server'],
            },
            {
              sourceTag: 'runtime:web',
              onlyDependOnLibsWithTags: ['runtime:agnostic', 'runtime:web'],
            },
          ],
        },
      ],
      '@typescript-eslint/no-namespace': 'off',
      '@typescript-eslint/consistent-type-imports': 'error',
      'lines-between-class-members': [
        'error',
        'always',
        { exceptAfterSingleLine: true },
      ],
      '@typescript-eslint/consistent-type-assertions': [
        'error',
        {
          assertionStyle: 'as',
          objectLiteralTypeAssertions: 'never',
        },
      ],
      'no-else-return': ['error'],
      curly: ['error'],
      'local-rules/require-complete-jsdoc': ['error'],
    },
  },
  {
    files: [
      '**/repositories/*.ts',
      '**/providers/*.ts',
      '**/*.repository.ts',
      '**/*.provider.ts',
    ],
    rules: {
      'local-rules/no-this-in-object-methods': ['error'],
    },
  },
  {
    files: ['**/*.spec.ts'],
    languageOptions: {
      globals: {
        describe: 'readonly',
        it: 'readonly',
        expect: 'readonly',
        vi: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
      },
    },
    rules: {},
  },
  {
    files: [
      '**/*.ts',
      '**/*.tsx',
      '**/*.cts',
      '**/*.mts',
      '**/*.js',
      '**/*.jsx',
      '**/*.cjs',
      '**/*.mjs',
    ],
    // Override or add rules here
    rules: {},
  },
];
