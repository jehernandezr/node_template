import { writeFileSync } from 'node:fs';
import { CliCommandLine, CliExit } from './cli-command-line.ts';
import {
  PlanChanges,
  type PlanChangesDocument,
  type TerraformPlan,
} from './plan-changes.ts';
import type { Writable } from 'node:stream';

const USAGE = [
  'Usage:',
  '  plan-changes-cli.ts summary <show.json> <changes.json> <label>',
  '  plan-changes-cli.ts check <preview changes.json> <changes.json>',
  '  plan-changes-cli.ts count <changes.json>',
].join('\n');

const COMMAND = Object.freeze({
  summary: 'summary',
  check: 'check',
  count: 'count',
});

const COMMAND_LINE = new CliCommandLine(USAGE, {
  [COMMAND.summary]: 3,
  [COMMAND.check]: 2,
  [COMMAND.count]: 1,
});

/**
 * Command line of PlanChanges for deploy-aws.sh: writes the changes of a saved plan, checks a plan against its
 * preview and counts the changes.
 */
export class PlanChangesCli {
  /**
   * Runs one command.
   * @param argv Command and its files.
   * @param out Stream that receives the Markdown summary or the count.
   * @param err Stream that receives the usage or the unlisted destroys.
   * @returns 0 on success, 1 when a plan destroys what its preview did not list, 2 on a usage error.
   */
  static main(argv: string[], out: Writable, err: Writable): number {
    return COMMAND_LINE.run(argv, err, (command, files) =>
      PlanChangesCli.#execute(command, files, out, err),
    );
  }

  static #execute(
    command: string,
    files: string[],
    out: Writable,
    err: Writable,
  ): number {
    if (command === COMMAND.summary) {
      const [show, target, label] = files;
      const changes = PlanChanges.fromPlan(
        CliCommandLine.readJson<TerraformPlan>(show),
      );
      writeFileSync(target, `${JSON.stringify(changes.toJSON(), null, 2)}\n`);
      out.write(changes.markdown(label));
      return CliExit.Success;
    }
    if (command === COMMAND.count) {
      out.write(
        `${PlanChanges.fromJSON(CliCommandLine.readJson<PlanChangesDocument>(files[0])).changes.length}\n`,
      );
      return CliExit.Success;
    }
    const [preview, planned] = files;
    const unlisted = PlanChanges.fromJSON(
      CliCommandLine.readJson<PlanChangesDocument>(planned),
    ).unlistedDestroys(
      PlanChanges.fromJSON(
        CliCommandLine.readJson<PlanChangesDocument>(preview),
      ),
    );
    if (unlisted.length === 0) return CliExit.Success;
    err.write(
      `The plan destroys or replaces addresses its preview did not list:\n${unlisted.map((address) => `  ${address}`).join('\n')}\n`,
    );
    return CliExit.Failed;
  }
}

process.exitCode = PlanChangesCli.main(
  process.argv.slice(2),
  process.stdout,
  process.stderr,
);
