import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TerminationSignal } from '../../termination-signal.enum.js';

/** How a child process ended and what it wrote to stderr. */
export interface ChildProcessEnd {
  readonly code: number | null;
  readonly stderr: string;
}

/**
 * Runs `failing-shutdown-process.ts` in a real Node process through `tsx`, so the test sees what the process prints
 * before it exits, which a process double cannot show. The child gets a temporary folder of its own for the `tsx`
 * cache, removed once it ends.
 */
export class TerminationChildProcess {
  static readonly FAILURE = 'shutdown timed out in the child process';
  private static readonly SCRIPT = join(
    __dirname,
    'failing-shutdown-process.ts',
  );
  private static readonly READY = 'ready';

  /**
   * Starts the child, waits until it listens for the signals, sends it the signal and waits for it to end.
   * @param signal Signal to send.
   * @returns The exit code and the stderr of the child.
   */
  async terminate(
    signal: TerminationSignal = TerminationSignal.Terminate,
  ): Promise<ChildProcessEnd> {
    const temporary = mkdtempSync(join(tmpdir(), 'termination-child-'));
    try {
      return await this.run(signal, temporary);
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  }

  private async run(
    signal: TerminationSignal,
    temporary: string,
  ): Promise<ChildProcessEnd> {
    const child = spawn(
      process.execPath,
      [
        '--import',
        'tsx',
        TerminationChildProcess.SCRIPT,
        TerminationChildProcess.FAILURE,
      ],
      {
        cwd: __dirname,
        env: { ...process.env, TMPDIR: temporary },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );
    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    const exited = once(child, 'exit') as Promise<[number | null]>;
    await new Promise<void>((resolve, reject) => {
      let stdout = '';
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        stdout += chunk;
        if (stdout.includes(TerminationChildProcess.READY)) {
          resolve();
        }
      });
      child.once('exit', () =>
        reject(new Error(`the child ended before it was ready: ${stderr}`)),
      );
    });
    child.kill(signal);
    const [code] = await exited;
    return { code, stderr };
  }
}
