const { readFileSync } = require('fs');
const { nxPreset } = require('@nx/jest/preset');

const swcJestConfig = JSON.parse(
  readFileSync(`${__dirname}/.spec.swcrc`, 'utf-8'),
);
swcJestConfig.swcrc = false;

/**
 * Not called jest.config.cjs so Nx does not add it to `test` or `test-int`: the suite runs only with `deploy-smoke:run`,
 * against the environment that `SMOKE_BASE_URL` names, signing up a new account in `SMOKE_EMAIL_DOMAIN` and reading its
 * emails from the SES inbox queue that `SMOKE_INBOX_QUEUE_URL` names. It starts no containers.
 */
module.exports = {
  ...nxPreset,
  displayName: 'deploy-smoke',
  testEnvironment: 'node',
  transform: {
    '^.+\\.[tj]s$': ['@swc/jest', swcJestConfig],
  },
  moduleFileExtensions: ['ts', 'js', 'html'],
  testMatch: ['<rootDir>/src/**/__tests__/**/*.e2e-spec.ts'],
};
