import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { AppBundler } from './app-bundler.js';
import { DecoratorMetadataPlugin } from './decorator-metadata-plugin.js';

const USAGE = 'Usage: app-bundler <project> <project-folder>';
const ENTRYPOINTS = 'src/entrypoints';
const NOT_AN_ENTRY = 'instrumentation.ts';

async function main(args: readonly string[]): Promise<number> {
  const [projectName, projectRoot] = args;
  if (!projectName || !projectRoot) {
    console.error(USAGE);
    return 2;
  }
  const folder = join(process.cwd(), projectRoot, ENTRYPOINTS);
  if (!existsSync(folder)) {
    console.error(`${projectRoot} has no ${ENTRYPOINTS} folder (ADR 0051)`);
    return 2;
  }
  const entryPoints = readdirSync(folder)
    .filter((file) => file.endsWith('.ts') && file !== NOT_AN_ENTRY)
    .map((file) => `${ENTRYPOINTS}/${file}`);
  const bundler = new AppBundler(process.cwd(), [
    new DecoratorMetadataPlugin().toPlugin(),
  ]);
  const outdir = await bundler.bundle({
    projectName,
    projectRoot,
    entryPoints,
    outbase: ENTRYPOINTS,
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
