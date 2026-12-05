import tseslint from 'typescript-eslint';
import { commentsPlugin } from './backend/eslint.comments.mjs';

/**
 * Comment rules of the backend applied to the tooling of the repository: the skill scripts and hooks under `.claude`,
 * the front tools and the infrastructure scripts. Tooling scripts are read more than they are called, so their private
 * methods carry a JSDoc too. The workflow scripts under `.claude/workflows` are run by the agent harness and are not
 * part of the repository tooling. The only TypeScript here is the pipeline and rehearsal scripts under `backend/infra`,
 * which Node runs by stripping the types, and they document their public methods.
 */
export default [
  {
    files: ['**/*.mjs', '**/*.js'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  },
  {
    files: ['**/*.cjs'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'commonjs' },
  },
  {
    files: ['**/*.ts'],
    languageOptions: { parser: tseslint.parser, sourceType: 'module' },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: { '@typescript-eslint/no-explicit-any': 'error' },
  },
  {
    files: ['**/*.mjs', '**/*.js', '**/*.cjs', '**/*.ts'],
    plugins: { comments: commentsPlugin },
    rules: { 'comments/no-inline-comments': 'error' },
  },
  {
    files: ['**/*.mjs', '**/*.js', '**/*.cjs'],
    ignores: ['**/__tests__/**', '**/*.test.mjs'],
    rules: {
      'comments/require-public-jsdoc': ['error', { privateMethods: true }],
    },
  },
  {
    files: [
      'backend/infra/scripts/**/*.mjs',
      'backend/infra/rehearsal/**/*.mjs',
      '**/*.ts',
    ],
    ignores: ['**/__tests__/**'],
    rules: {
      'comments/require-public-jsdoc': ['error', { privateMethods: false }],
    },
  },
];
