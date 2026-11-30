import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Runs `root-span-export-process.ts` in a real Node process through `tsx`: the OTLP exporters load their HTTP
 * transport with a dynamic import, which Jest cannot run. The child gets a temporary folder of its own for the
 * `tsx` cache, removed once it ends.
 */
export class RootSpanExport {
  private static readonly SCRIPT = join(
    __dirname,
    'root-span-export-process.ts',
  );

  constructor(private readonly endpoint: string) {}

  /**
   * Exports root spans from a child process with the given environment and waits for it to end.
   * @param env Variables added to the environment of the child.
   * @param count Root spans to start and end.
   * @param lateHeaders Value of `OTEL_EXPORTER_OTLP_HEADERS` the child passes to `useExportHeaders` after start.
   * @returns The exit code and the stderr of the child.
   */
  async run(
    env: Readonly<Record<string, string>>,
    count: number,
    lateHeaders?: string,
  ): Promise<{ readonly code: number | null; readonly stderr: string }> {
    const temporary = mkdtempSync(join(tmpdir(), 'root-span-export-'));
    try {
      const child = spawn(
        process.execPath,
        [
          '--import',
          'tsx',
          RootSpanExport.SCRIPT,
          this.endpoint,
          String(count),
          ...(lateHeaders === undefined ? [] : [lateHeaders]),
        ],
        {
          cwd: __dirname,
          env: {
            ...process.env,
            SERVICE_NAME: 'orders',
            DEPLOY_ENVIRONMENT: 'dev',
            ...env,
            TMPDIR: temporary,
          },
          stdio: ['ignore', 'ignore', 'pipe'],
        },
      );
      let stderr = '';
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (chunk: string) => {
        stderr += chunk;
      });
      const [code] = (await once(child, 'exit')) as [number | null];
      return { code, stderr };
    } finally {
      rmSync(temporary, { recursive: true, force: true });
    }
  }
}
