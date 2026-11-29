import { readFileSync, writeFileSync } from 'node:fs';
import { PlanChanges } from './plan-changes.mjs';

const USAGE = [
  'Usage:',
  '  plan-changes-cli.mjs summary <show.json> <changes.json> <label>',
  '  plan-changes-cli.mjs check <preview changes.json> <changes.json>',
  '  plan-changes-cli.mjs count <changes.json>',
].join('\n');

const COMMAND = Object.freeze({
  summary: 'summary',
  check: 'check',
  count: 'count',
});

const ARITY = Object.freeze({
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
   * @param {string[]} argv Command and its files.
   * @param {import('node:stream').Writable} out Stream that receives the Markdown summary or the count.
   * @param {import('node:stream').Writable} err Stream that receives the usage or the unlisted destroys.
   * @returns {number} 0 on success, 1 when a plan destroys what its preview did not list, 2 on a usage error.
   */
  static main(argv, out, err) {
    const [command, ...files] = argv;
    if (!Object.hasOwn(ARITY, command) || files.length !== ARITY[command]) {
      err.write(`${USAGE}\n`);
      return 2;
    }
    if (command === COMMAND.summary) {
      const [show, target, label] = files;
      const changes = PlanChanges.fromPlan(PlanChangesCli.#read(show));
      writeFileSync(target, `${JSON.stringify(changes.toJSON(), null, 2)}\n`);
      out.write(changes.markdown(label));
      return 0;
    }
    if (command === COMMAND.count) {
      out.write(
        `${PlanChanges.fromJSON(PlanChangesCli.#read(files[0])).changes.length}\n`,
      );
      return 0;
    }
    const [preview, planned] = files;
    const unlisted = PlanChanges.fromJSON(
      PlanChangesCli.#read(planned),
    ).unlistedDestroys(PlanChanges.fromJSON(PlanChangesCli.#read(preview)));
    if (unlisted.length === 0) return 0;
    err.write(
      `The plan destroys or replaces addresses its preview did not list:\n${unlisted.map((address) => `  ${address}`).join('\n')}\n`,
    );
    return 1;
  }

  static #read(file) {
    return JSON.parse(readFileSync(file, 'utf8'));
  }
}

process.exitCode = PlanChangesCli.main(
  process.argv.slice(2),
  process.stdout,
  process.stderr,
);
