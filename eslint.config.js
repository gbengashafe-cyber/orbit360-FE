import js from '@eslint/js';
import eslintConfigPrettier from 'eslint-config-prettier/flat';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import { FlatCompat } from '@eslint/eslintrc';

const compat = new FlatCompat({
  baseDirectory: import.meta.dirname,
  recommendedConfig: js.configs.recommended,
});

export default [
  { ignores: ['dist'] },
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    settings: { react: { version: '18.3' } },
    plugins: {
      react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...js.configs.recommended.rules,
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules,
      ...reactHooks.configs.recommended.rules,
      'react/jsx-no-target-blank': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'react/prop-types': 'off',
    },
  },
  ...compat.extends('google').map((config) => {
    const rules = { ...config.rules };
    delete rules['valid-jsdoc'];
    delete rules['require-jsdoc'];

    return {
      ...config,
      files: ['**/*.{js,jsx}'],
      rules,
    };
  }),
  eslintConfigPrettier,

  // Re-enable rules that must come after eslint-config-prettier.
  {
    files: ['**/*.{js,jsx}'],
    plugins: { react },
    rules: {
      // Braces on every block. Prettier disables `curly`, so it must be set last.
      curly: ['error', 'all'],

      // Naming: no snake_case identifiers; PascalCase and UPPER_CASE are allowed.
      camelcase: ['error', { properties: 'never', ignoreDestructuring: false }],
      'new-cap': ['error', { newIsCap: true, capIsNew: false }],
      'react/jsx-pascal-case': ['error', { allowAllCaps: false }],
    },
  },
];
