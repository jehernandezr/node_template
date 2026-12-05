import { readFileSync } from 'node:fs';
import { ArtifactManifest } from './artifact-manifest.ts';
import type { Writable } from 'node:stream';

const USAGE = [
  'Usage:',
  '  artifact-manifest-cli.ts merge <commit> <entries dir>',
  '  artifact-manifest-cli.ts services <manifest.json>',
  '  artifact-manifest-cli.ts field <manifest.json> <service> <digest|sha256|key>',
  '  artifact-manifest-cli.ts variables <manifest.json> <service> <registry> <ecr prefix> <bucket> <object version>',
].join('\n');

const COMMAND = Object.freeze({
  merge: 'merge',
  services: 'services',
  field: 'field',
  variables: 'variables',
});

const FIELD = Object.freeze({
  digest: 'digest',
  sha256: 'sha256',
  key: 'key',
});

const ARITY: Readonly<Record<string, number>> = Object.freeze({
  [COMMAND.merge]: 2,
  [COMMAND.services]: 1,
  [COMMAND.field]: 3,
  [COMMAND.variables]: 6,
});

/**
 * Command line of ArtifactManifest for the pipeline scripts: merges the per-service entries, lists the services,
 * prints one field and prints the Terraform variables of a service as KEY=value lines.
 */
export class ArtifactManifestCli {
  /**
   * Runs one command.
   * @param argv Command and its arguments.
   * @param out Stream that receives the result.
   * @param err Stream that receives the usage or the error.
   * @returns 0 on success, 1 on an invalid manifest, 2 on a usage error.
   */
  static main(argv: string[], out: Writable, err: Writable): number {
    const [command, ...args] = argv;
    if (!Object.hasOwn(ARITY, command) || args.length !== ARITY[command]) {
      err.write(`${USAGE}\n`);
      return 2;
    }
    try {
      out.write(ArtifactManifestCli.#execute(command, args));
      return 0;
    } catch (error) {
      err.write(`${(error as Error).message}\n`);
      return 1;
    }
  }

  static #execute(command: string, args: string[]): string {
    if (command === COMMAND.merge) {
      return `${JSON.stringify(ArtifactManifest.fromEntries(args[0], args[1]))}\n`;
    }
    const manifest = new ArtifactManifest(
      JSON.parse(readFileSync(args[0], 'utf8')),
    );
    if (command === COMMAND.services) {
      return manifest
        .services()
        .map((service) => `${service}\n`)
        .join('');
    }
    const service = args[1];
    if (command === COMMAND.field) {
      if (args[2] === FIELD.key) return `${manifest.packageKey(service)}\n`;
      const field = args[2];
      if (field !== FIELD.digest && field !== FIELD.sha256) {
        throw new Error(`Unknown field ${field}`);
      }
      return `${manifest.entry(service)[field]}\n`;
    }
    const [registry, ecrPrefix, bucket, objectVersion] = args.slice(2);
    return Object.entries(
      manifest.variables(service, {
        registry,
        ecrPrefix,
        bucket,
        objectVersion,
      }),
    )
      .map(([key, value]) => `${key}='${value.replaceAll("'", "'\\''")}'\n`)
      .join('');
  }
}

process.exitCode = ArtifactManifestCli.main(
  process.argv.slice(2),
  process.stdout,
  process.stderr,
);
