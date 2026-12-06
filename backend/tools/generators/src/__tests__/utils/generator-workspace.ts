import { join } from 'node:path';
import { GeneratedFileWriter } from '../../generated-file-writer.ts';
import { GeneratorSmoke } from '../../generator-smoke.ts';
import { ModuleGenerator } from '../../module-generator.ts';
import { NodeFileSystem } from '../../node-file-system.ts';
import { ServiceGenerator } from '../../service-generator.ts';
import { SkeletonVerifier } from '../../skeleton-verifier.ts';
import { TemplateRenderer } from '../../template-renderer.ts';
import { TemplateSource } from '../../template-source.ts';
import { InMemoryFileSystem } from './in-memory-file-system.ts';
import { InMemoryWorkspaceCopier } from './in-memory-workspace-copier.ts';
import { RecordingCommandRunner } from './recording-command-runner.ts';
import { UnchangedFormatter } from './unchanged-formatter.ts';

/**
 * The generators with the real repository templates and an in-memory `backend/`, where they write. This way the
 * tests exercise the published templates without touching the disk.
 */
export class GeneratorWorkspace {
  static readonly BACKEND = '/backend';
  private static readonly TEMPLATES = join(
    __dirname,
    '..',
    '..',
    '..',
    'templates',
  );
  private static readonly REPOSITORY_BACKEND = join(
    __dirname,
    '..',
    '..',
    '..',
    '..',
    '..',
  );

  readonly backend = new InMemoryFileSystem();
  readonly writer = new GeneratedFileWriter(
    this.backend,
    new UnchangedFormatter(),
    GeneratorWorkspace.BACKEND,
  );
  private readonly templates = new TemplateSource(
    new NodeFileSystem(),
    GeneratorWorkspace.TEMPLATES,
  );
  private readonly renderer = new TemplateRenderer();
  readonly services = new ServiceGenerator(
    this.templates,
    this.renderer,
    this.writer,
  );
  readonly modules = new ModuleGenerator(
    this.templates,
    this.renderer,
    this.writer,
  );
  readonly verifier = new SkeletonVerifier(
    this.templates,
    this.services,
    this.writer,
  );

  readonly copy = new InMemoryFileSystem();
  readonly copier = new InMemoryWorkspaceCopier(this.copy, {
    tsconfig: '{"compilerOptions":{"paths":{}}}',
    eslintConfig: "...['tasks'].map(",
  });
  readonly runner = new RecordingCommandRunner();
  smoke = new GeneratorSmoke(this.copier, this.runner, this.copy);

  /** The text of a `backend/` file in memory. */
  file(path: string): Promise<string> {
    return this.backend.read(`${GeneratorWorkspace.BACKEND}/${path}`);
  }

  /** The text of a `backend/` file as it is in the repository. */
  static repositoryFile(path: string): Promise<string> {
    return new NodeFileSystem().read(
      join(GeneratorWorkspace.REPOSITORY_BACKEND, path),
    );
  }

  /** Copies the reference service files into memory as they are in the repository. */
  async copyReference(paths: readonly string[]): Promise<void> {
    const disk = new NodeFileSystem();
    for (const path of paths) {
      await this.backend.write(
        `${GeneratorWorkspace.BACKEND}/${path}`,
        await disk.read(join(GeneratorWorkspace.REPOSITORY_BACKEND, path)),
      );
    }
  }
}
