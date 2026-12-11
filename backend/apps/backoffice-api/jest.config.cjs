const { readFileSync } = require('fs');

const swcJestConfig = JSON.parse(
  readFileSync(`${__dirname}/.spec.swcrc`, 'utf-8'),
);

swcJestConfig.swcrc = false;

module.exports = {
  displayName: 'backoffice-api',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['@swc/jest', swcJestConfig],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  /** @nestjs/*, uid and load-esm are published only as ESM: Jest has to transform them to load them. */
  transformIgnorePatterns: [
    '/node_modules/(?!(\\.pnpm/)?(@nestjs\\+|@nestjs/|uid@|uid/|load-esm@|load-esm/))',
  ],
  /** The entry points start the real process: their tests only read their text. */
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/__tests__/',
    'src/entrypoints/',
  ],
  /** SWC emits a `typeof X === 'undefined'` branch for each decorated parameter type that Istanbul counts as uncovered; V8 measures only the code that runs. */
  coverageProvider: 'v8',
  coverageDirectory: 'test-output/jest/coverage',
};
