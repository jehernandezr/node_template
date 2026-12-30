const { readFileSync } = require('fs');

const swcJestConfig = JSON.parse(
  readFileSync(`${__dirname}/.spec.swcrc`, 'utf-8'),
);

swcJestConfig.swcrc = false;

module.exports = {
  displayName: 'contracts-export',
  preset: '../../jest.preset.js',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['@swc/jest', swcJestConfig],
  },
  /** NestJS 12 is published only as ESM; Jest runs on CommonJS, so it is transpiled. */
  transformIgnorePatterns: ['/node_modules/(?!(\\.pnpm/)?@nestjs[+/])'],
  moduleFileExtensions: ['ts', 'js', 'html'],
  coverageDirectory: 'test-output/jest/coverage',
  /** main.ts only composes, and the module loader and prettier use dynamic import(), which jest does not run without --experimental-vm-modules. contracts-export:check covers them. */
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/__tests__/',
    '/main\\.ts$',
    '/node-module-loader\\.ts$',
    '/prettier-artifact-renderer\\.ts$',
  ],
};
