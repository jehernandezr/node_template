import { readFileSync } from 'node:fs';
import { OneOffTask } from './one-off-task.mjs';

const USAGE = [
  'Usage:',
  '  one-off-task-cli.mjs definition <task.json> <kind> <family> <image> <region>',
  '  one-off-task-cli.mjs network <task.json> <kind>',
  '  one-off-task-cli.mjs cluster <task.json> <kind>',
  '  one-off-task-cli.mjs outcome <describe-tasks.json>',
].join('\n');

const COMMAND = Object.freeze({
  definition: 'definition',
  network: 'network',
  cluster: 'cluster',
  outcome: 'outcome',
});

const ARITY = Object.freeze({
  [COMMAND.definition]: 5,
  [COMMAND.network]: 2,
  [COMMAND.cluster]: 2,
  [COMMAND.outcome]: 1,
});

/**
 * Command line of OneOffTask for run-one-off-task.sh: prints the task definition, the network and the cluster of a
 * service-base task output, and checks how the stopped task ended.
 */
export class OneOffTaskCli {
  /**
   * Runs one command.
   * @param {string[]} argv Command and its arguments.
   * @param {import('node:stream').Writable} out Stream that receives the JSON, the cluster or the outcome.
   * @param {import('node:stream').Writable} err Stream that receives the usage or the error.
   * @returns {number} 0 on success, 1 when the task failed or the output is unusable, 2 on a usage error.
   */
  static main(argv, out, err) {
    const [command, ...args] = argv;
    if (!Object.hasOwn(ARITY, command) || args.length !== ARITY[command]) {
      err.write(`${USAGE}\n`);
      return 2;
    }
    try {
      return OneOffTaskCli.#execute(command, args, out, err);
    } catch (error) {
      err.write(`${error.message}\n`);
      return 1;
    }
  }

  static #execute(command, args, out, err) {
    if (command === COMMAND.outcome) {
      const { exitCode, reason } = OneOffTask.outcome(
        OneOffTaskCli.#read(args[0]),
      );
      if (exitCode === 0) return 0;
      err.write(`The task ended with exit code ${exitCode}: ${reason}\n`);
      return 1;
    }
    const [file, kind, ...rest] = args;
    const task = new OneOffTask(OneOffTaskCli.#read(file), kind);
    if (command === COMMAND.cluster) {
      out.write(`${task.cluster}\n`);
    } else if (command === COMMAND.network) {
      out.write(`${JSON.stringify(task.network())}\n`);
    } else {
      out.write(`${JSON.stringify(task.definition(...rest))}\n`);
    }
    return 0;
  }

  static #read(file) {
    return JSON.parse(readFileSync(file, 'utf8'));
  }
}

process.exitCode = OneOffTaskCli.main(
  process.argv.slice(2),
  process.stdout,
  process.stderr,
);
