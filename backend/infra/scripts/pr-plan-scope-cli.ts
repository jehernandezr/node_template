import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrPlanScope } from './pr-plan-scope.ts';
import type { Writable } from 'node:stream';

/** Command line of PrPlanScope for plan-pr.sh: reads the changed files on stdin and prints one target per line. */
export class PrPlanScopeCli {
  static #DEFAULT_ROOT = fileURLToPath(
    new URL('../terraform', import.meta.url),
  );

  /**
   * Prints the targets of the changed files.
   * @param input Changed paths, one per line.
   * @param env Process environment; TF_ROOT overrides the Terraform root.
   * @param out Stream that receives the targets.
   * @returns 0.
   */
  static main(
    input: string,
    env: Record<string, string | undefined>,
    out: Writable,
  ): number {
    const services = join(
      env.TF_ROOT || PrPlanScopeCli.#DEFAULT_ROOT,
      'environments',
      'dev',
      'services',
    );
    const scope = new PrPlanScope(
      readdirSync(services).filter((name) =>
        statSync(join(services, name)).isDirectory(),
      ),
    );
    for (const target of scope.targets(input.split('\n').filter(Boolean))) {
      out.write(`${target.join(' ')}\n`);
    }
    return 0;
  }
}

process.exitCode = PrPlanScopeCli.main(
  readFileSync(0, 'utf8'),
  process.env,
  process.stdout,
);
