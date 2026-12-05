import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AppBundler } from './app-bundler.js';
import { DecoratorMetadataPlugin } from './decorator-metadata-plugin.js';

const USAGE = 'Usage: app-bundler <project> <project-folder>';
const ENTRYPOINTS = 'src/entrypoints';
const LEGACY_ENTRY = 'src/main.ts';
const ENTRY_FLAG = '--entry=';
const NOT_AN_ENTRY = 'instrumentation.ts';

async function main(args: readonly string[]): Promise<number> {
  const [projectName, projectRoot, ...flags] = args;
  if (!projectName || !projectRoot) {
    console.error(USAGE);
    return 2;
  }
  const folder = join(process.cwd(), projectRoot, ENTRYPOINTS);
  const entryPoints = existsSync(folder)
    ? readdirSync(folder)
        .filter((file) => file.endsWith('.ts') && file !== NOT_AN_ENTRY)
        .map((file) => `${ENTRYPOINTS}/${file}`)
    : [
        LEGACY_ENTRY,
        ...flags
          .filter((flag) => flag.startsWith(ENTRY_FLAG))
          .map((flag) => flag.slice(ENTRY_FLAG.length)),
      ];
  const bundler = new AppBundler(process.cwd(), [
    new DecoratorMetadataPlugin().toPlugin(),
  ]);
  const outdir = await bundler.bundle({
    projectName,
    projectRoot,
    entryPoints,
    outbase: existsSync(folder) ? ENTRYPOINTS : 'src',
  });
  console.log(`Bundled ${projectName} into ${outdir}`);
  return 0;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
