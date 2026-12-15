import { CliCommandLine, CliExit } from './cli-command-line.ts';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CommandRunner } from './command-runner.ts';
import {
  ConfigCoverage,
  ConfigCoverageRun,
  TerraformTestPlanner,
} from './config-coverage.ts';

const USAGE =
  'Usage: config-coverage-cli.ts [--write]\nPlans every service of every environment with mocked providers, fails on a required variable without a source and checks docs/runbooks/configuration.md; --write rewrites that file. TERRAFORM_BIN names the terraform executable.';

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
   * @param argv Arguments after the script name.
   * @returns The exit code: 0 when covered and up to date, 1 on a failure, 2 on bad arguments.
   */
  static main(argv: string[]): number {
    if (argv.some((arg) => arg !== ConfigCoverageCli.WRITE)) {
      console.error(USAGE);
      return CliExit.Usage;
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
        CliCommandLine.readJson(ConfigCoverageCli.REQUIREMENTS),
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
        'docs/runbooks/configuration.md is out of date: run node backend/infra/scripts/config-coverage-cli.ts --write',
      );
    }
    if (failures.length > 0) {
      console.error(`\nFailures:\n${failures.map((f) => `- ${f}`).join('\n')}`);
      return CliExit.Failed;
    }
    console.log('\nEvery required variable has a source.');
    return CliExit.Success;
  }
}

process.exitCode = ConfigCoverageCli.main(process.argv.slice(2));
