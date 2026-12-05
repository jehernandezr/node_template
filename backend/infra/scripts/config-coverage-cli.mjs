import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CommandRunner } from './command-runner.mjs';
import {
  ConfigCoverage,
  ConfigCoverageRun,
  TerraformTestPlanner,
} from './config-coverage.mjs';

const USAGE =
  'Usage: config-coverage-cli.mjs [--write]\nPlans every service of every environment with mocked providers, fails on a required variable without a source and checks docs/runbooks/configuration.md; --write rewrites that file. TERRAFORM_BIN names the terraform executable.';

/** Command line of the configuration coverage check. */
export class ConfigCoverageCli {
  static TERRAFORM_ROOT = fileURLToPath(
    new URL('../terraform', import.meta.url),
  );
  static REQUIREMENTS = fileURLToPath(
    new URL('../terraform/config-requirements.json', import.meta.url),
  );
  static DOCUMENT = fileURLToPath(
    new URL('../../../docs/runbooks/configuration.md', import.meta.url),
  );
  static WRITE = '--write';

  /**
   * Parses the arguments, runs the check and compares or writes the runbook.
   * @param {string[]} argv Arguments after the script name.
   * @returns {number} The exit code: 0 when covered and up to date, 1 on a failure, 2 on bad arguments.
   */
  static main(argv) {
    if (argv.some((arg) => arg !== ConfigCoverageCli.WRITE)) {
      console.error(USAGE);
      return 2;
    }
    const write = argv.includes(ConfigCoverageCli.WRITE);
    const { failures, document } = new ConfigCoverageRun(
      ConfigCoverageCli.TERRAFORM_ROOT,
      new TerraformTestPlanner(
        ConfigCoverageCli.TERRAFORM_ROOT,
        process.env.TERRAFORM_BIN ?? 'terraform',
        new CommandRunner(),
      ),
      new ConfigCoverage(
        JSON.parse(readFileSync(ConfigCoverageCli.REQUIREMENTS, 'utf8')),
      ),
      (line) => console.log(line),
    ).run();
    if (write) {
      writeFileSync(ConfigCoverageCli.DOCUMENT, document);
    } else if (
      !existsSync(ConfigCoverageCli.DOCUMENT) ||
      readFileSync(ConfigCoverageCli.DOCUMENT, 'utf8') !== document
    ) {
      failures.push(
        'docs/runbooks/configuration.md is out of date: run node backend/infra/scripts/config-coverage-cli.mjs --write',
      );
    }
    if (failures.length > 0) {
      console.error(`\nFailures:\n${failures.map((f) => `- ${f}`).join('\n')}`);
      return 1;
    }
    console.log('\nEvery required variable has a source.');
    return 0;
  }
}

process.exitCode = ConfigCoverageCli.main(process.argv.slice(2));
