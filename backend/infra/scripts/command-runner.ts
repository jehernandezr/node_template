import {
  spawnSync,
  type SpawnSyncReturns,
  type StdioOptions,
} from 'node:child_process';
import { closeSync, openSync, readFileSync } from 'node:fs';

/** How a command runs: its folder, its environment and whether it writes to this process's output. */
export type CommandOptions = {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
  inherit?: boolean;
  transcript?: string;
};

/** The exit code and output of a finished command. */
export type CommandResult = { status: number; stdout: string; stderr: string };

/**
 * Runs a command and returns its exit code and output, without throwing on a non-zero exit. With `inherit` the command
 * writes to this process's output and nothing is returned; with a `transcript` file as well, its error output goes to
 * that file and is copied to this process's error output once the command ends. Without `env` it gets the current
 * environment.
 */
export class CommandRunner {
  /**
   * Runs a command to its end.
   * @param command Executable.
   * @param args Arguments.
   * @param options `cwd`, `env`, `inherit`, the flag that hands the output to this process, and
   *   `transcript`, a file that receives the error output of an inherited run, copied to this process once it ends.
   * @returns The result.
   */
  run(
    command: string,
    args: string[],
    options: CommandOptions = {},
  ): CommandResult {
    const transcript =
      options.inherit && options.transcript !== undefined
        ? openSync(options.transcript, 'w')
        : undefined;
    const stdio: StdioOptions = options.inherit
      ? ['inherit', 'inherit', transcript ?? 'inherit']
      : 'pipe';
    let result: SpawnSyncReturns<string>;
    try {
      result = spawnSync(command, args, {
        cwd: options.cwd,
        env: options.env,
        stdio,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });
    } finally {
      if (transcript !== undefined) closeSync(transcript);
    }
    if (options.transcript !== undefined && transcript !== undefined)
      process.stderr.write(readFileSync(options.transcript, 'utf8'));
    if (result.error) throw result.error;
    return {
      status: result.status ?? 1,
      stdout: result.stdout ?? '',
      stderr: result.stderr ?? '',
    };
  }
}
