import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ConsoleOutput } from './console-output.ts';
import { GeneratedFileWriter } from './generated-file-writer.ts';
import { GeneratorCommand, GeneratorExitCode } from './generator-command.ts';
import { GeneratorSmoke } from './generator-smoke.ts';
import { ModuleGenerator } from './module-generator.ts';
import { NodeCommandRunner } from './node-command-runner.ts';
import { NodeFileSystem } from './node-file-system.ts';
import { NodeWorkspaceCopier } from './node-workspace-copier.ts';
import { PrettierFormatter } from './prettier-formatter.ts';
import { ServiceGenerator } from './service-generator.ts';
import { SkeletonVerifier } from './skeleton-verifier.ts';
import { TemplateRenderer } from './template-renderer.ts';
import { TemplateSource } from './template-source.ts';

/** Command line entry point: assembles the pieces over the disk and runs the subcommand. */
async function main(args: readonly string[]): Promise<GeneratorExitCode> {
  const files = new NodeFileSystem();
  const templates = new TemplateSource(
    files,
    join(dirname(fileURLToPath(import.meta.url)), '..', 'templates'),
  );
  const renderer = new TemplateRenderer();
  const writer = new GeneratedFileWriter(
    files,
    new PrettierFormatter(),
    process.cwd(),
  );
  const services = new ServiceGenerator(templates, renderer, writer);
  return new GeneratorCommand(
    services,
    new ModuleGenerator(templates, renderer, writer),
    new SkeletonVerifier(templates, services, writer),
    new GeneratorSmoke(
      new NodeWorkspaceCopier(join(process.cwd(), '..')),
      new NodeCommandRunner(),
      files,
    ),
    new ConsoleOutput(),
  ).run(args);
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = GeneratorExitCode.Failure;
  },
);
