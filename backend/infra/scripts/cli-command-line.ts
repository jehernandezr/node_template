import { readFileSync } from 'node:fs';
import type { Writable } from 'node:stream';

/** Exit code of an infra command line. */
export const CliExit = Object.freeze({
  Success: 0,
  Failed: 1,
  Usage: 2,
});

/**
 * What every infra command line shares: it knows its commands with their argument count, prints its usage for any
 * other call and turns a thrown error into its message and `CliExit.Failed`.
 */
export class CliCommandLine {
  readonly #usage: string;
  readonly #arity: Readonly<Record<string, number>>;

  /**
   * @param usage Text printed on a usage error.
   * @param arity Argument count of each command.
   */
  constructor(usage: string, arity: Readonly<Record<string, number>>) {
    this.#usage = usage;
    this.#arity = Object.freeze({ ...arity });
  }

  /**
   * Checks the command and its argument count, then runs it.
   * @param argv Command and its arguments.
   * @param err Stream that receives the usage or the error.
   * @param execute Runs a known command with its arguments and returns the exit code.
   * @returns The exit code of `execute`, `CliExit.Failed` when it throws or `CliExit.Usage`.
   */
  run(
    argv: readonly string[],
    err: Writable,
    execute: (command: string, args: string[]) => number,
  ): number {
    const [command = '', ...args] = argv;
    if (
      !Object.hasOwn(this.#arity, command) ||
      args.length !== this.#arity[command]
    ) {
      err.write(`${this.#usage}\n`);
      return CliExit.Usage;
    }
    try {
      return execute(command, args);
    } catch (error) {
      err.write(`${(error as Error).message}\n`);
      return CliExit.Failed;
    }
  }

  /**
   * Parses a JSON file the pipeline wrote, such as a Terraform output or a describe call, without checking its shape.
   * @param file Path of the file.
   * @returns Its parsed content.
   */
  static readJson<T>(file: string): T {
    return JSON.parse(readFileSync(file, 'utf8')) as T;
  }
}
