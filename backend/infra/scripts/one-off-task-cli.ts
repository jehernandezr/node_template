import { readFileSync } from 'node:fs';
import {
  OneOffTask,
  type DescribedTasks,
  type OneOffTaskOutput,
} from './one-off-task.ts';
import type { Writable } from 'node:stream';

const USAGE = [
  'Usage:',
  '  one-off-task-cli.ts definition <task.json> <kind> <family> <image> <region>',
  '  one-off-task-cli.ts network <task.json> <kind>',
  '  one-off-task-cli.ts cluster <task.json> <kind>',
  '  one-off-task-cli.ts outcome <describe-tasks.json>',
].join('\n');

const COMMAND = Object.freeze({
  definition: 'definition',
  network: 'network',
  cluster: 'cluster',
  outcome: 'outcome',
});

const ARITY: Readonly<Record<string, number>> = Object.freeze({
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
   * @param argv Command and its arguments.
   * @param out Stream that receives the JSON, the cluster or the outcome.
   * @param err Stream that receives the usage or the error.
   * @returns 0 on success, 1 when the task failed or the output is unusable, 2 on a usage error.
   */
  static main(argv: string[], out: Writable, err: Writable): number {
    const [command, ...args] = argv;
    if (!Object.hasOwn(ARITY, command) || args.length !== ARITY[command]) {
      err.write(`${USAGE}\n`);
      return 2;
    }
    try {
      return OneOffTaskCli.#execute(command, args, out, err);
    } catch (error) {
      err.write(`${(error as Error).message}\n`);
      return 1;
    }
  }

  static #execute(
    command: string,
    args: string[],
    out: Writable,
    err: Writable,
  ): number {
    if (command === COMMAND.outcome) {
      const { exitCode, reason } = OneOffTask.outcome(
        OneOffTaskCli.#read<DescribedTasks>(args[0]),
      );
      if (exitCode === 0) return 0;
      err.write(`The task ended with exit code ${exitCode}: ${reason}\n`);
      return 1;
    }
    const [file, kind, family, image, region] = args;
    const task = new OneOffTask(
      OneOffTaskCli.#read<OneOffTaskOutput>(file),
      kind,
    );
    if (command === COMMAND.cluster) {
      out.write(`${task.cluster}\n`);
    } else if (command === COMMAND.network) {
      out.write(`${JSON.stringify(task.network())}\n`);
    } else {
      out.write(`${JSON.stringify(task.definition(family, image, region))}\n`);
    }
    return 0;
  }

  static #read<T>(file: string): T {
    return JSON.parse(readFileSync(file, 'utf8'));
  }
}

process.exitCode = OneOffTaskCli.main(
  process.argv.slice(2),
  process.stdout,
  process.stderr,
);
