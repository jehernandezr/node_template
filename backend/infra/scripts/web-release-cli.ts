import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebBuildSettings, WebRelease } from './web-release.ts';
import type { Writable } from 'node:stream';

const USAGE = [
  'Usage:',
  '  web-release-cli.ts api-base-url <environment>',
  '  web-release-cli.ts uploads <build dir>',
  '  web-release-cli.ts stale <build dir> <bucket>   (bucket keys as a JSON array on stdin)',
  '  web-release-cli.ts source-maps                  (bucket keys as a JSON array on stdin)',
].join('\n');

const COMMAND = Object.freeze({
  apiBaseUrl: 'api-base-url',
  uploads: 'uploads',
  stale: 'stale',
  sourceMaps: 'source-maps',
});

const ARITY: Readonly<Record<string, number>> = Object.freeze({
  [COMMAND.apiBaseUrl]: 1,
  [COMMAND.uploads]: 1,
  [COMMAND.stale]: 2,
  [COMMAND.sourceMaps]: 0,
});

const DEFAULT_TERRAFORM_ROOT = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'terraform',
);

/**
 * Command line of WebRelease and WebBuildSettings for build-web.sh and publish-web.sh: the API base URL of an
 * environment, the upload groups of a build as `<cache-control>\t<key>\t<key>...` lines, the stale keys of the bucket
 * as `<key>\t<copy source>` lines and the source maps left in the bucket, one per line.
 */
export class WebReleaseCli {
  /**
   * Runs one command.
   * @param argv Command and its arguments.
   * @param stdin Reads the standard input.
   * @param out Stream that receives the result.
   * @param err Stream that receives the usage or the error.
   * @returns 0 on success, 1 on an error, 2 on a usage error.
   */
  static main(
    argv: string[],
    stdin: () => string,
    out: Writable,
    err: Writable,
  ): number {
    const [command, ...args] = argv;
    if (!Object.hasOwn(ARITY, command) || args.length !== ARITY[command]) {
      err.write(`${USAGE}\n`);
      return 2;
    }
    try {
      out.write(
        WebReleaseCli.#execute(command, args, stdin)
          .map((line) => `${line}\n`)
          .join(''),
      );
      return 0;
    } catch (error) {
      err.write(`${(error as Error).message}\n`);
      return 1;
    }
  }

  static #execute(
    command: string,
    args: string[],
    stdin: () => string,
  ): string[] {
    const release = new WebRelease();
    if (command === COMMAND.apiBaseUrl) {
      return [
        new WebBuildSettings(
          process.env.TF_ROOT ?? DEFAULT_TERRAFORM_ROOT,
        ).apiBaseUrl(args[0]),
      ];
    }
    if (command === COMMAND.uploads) {
      return release
        .uploads(WebRelease.filesOf(args[0]))
        .map((group) => [group.cacheControl, ...group.keys].join('\t'));
    }
    const keys = WebReleaseCli.#keys(stdin());
    if (command === COMMAND.sourceMaps) return release.sourceMaps(keys);
    const [dir, bucket] = args;
    return release
      .stale(WebRelease.filesOf(dir), keys)
      .map((key) => `${key}\t${release.copySource(bucket, key)}`);
  }

  static #keys(text: string): string[] {
    const keys = JSON.parse(text.trim() === '' ? 'null' : text) ?? [];
    if (!Array.isArray(keys) || keys.some((key) => typeof key !== 'string')) {
      throw new Error('The bucket keys are not a JSON array of strings');
    }
    return keys;
  }
}

process.exitCode = WebReleaseCli.main(
  process.argv.slice(2),
  () => readFileSync(0, 'utf8'),
  process.stdout,
  process.stderr,
);
