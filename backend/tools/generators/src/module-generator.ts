import type { GeneratedFileWriter } from './generated-file-writer.js';
import { GeneratorError, GeneratorErrorReason } from './generator-error.js';
import { MarkedFile } from './marked-file.js';
import { NameForms } from './name-forms.js';
import type { TemplateRenderer } from './template-renderer.js';
import type { TemplateSource } from './template-source.js';

/**
 * Adds a module to a generated service: its layers, its facade with a fake, its migrations block and, at the
 * `// generated:modules` markers, the module in `<service>-service.module.ts` with its tenant move manifest and
 * its shard migrations in `<service>.service.ts`.
 */
export class ModuleGenerator {
  static readonly KIND = 'module';
  /** First migrations block of a service without modules: after the platform and identity ones. */
  static readonly FIRST_RANGE = 1_797_000_100_000;
  static readonly RANGE_STEP = 100_000;
  private static readonly RANGE_VALUE = /=\s*([\d_]+)\s*,/g;

  constructor(
    private readonly templates: TemplateSource,
    private readonly renderer: TemplateRenderer,
    private readonly writer: GeneratedFileWriter,
  ) {}

  /**
   * Computes all changes before writing: if a marker is missing or a file already exists, it writes nothing.
   * @param serviceName Service that receives the module.
   * @param moduleName Name of the module, in kebab-case.
   * @throws GeneratorError `InvalidName`, `MissingService`, `MissingMarker` or `AlreadyExists`.
   */
  async generate(serviceName: string, moduleName: string): Promise<void> {
    const service = NameForms.of(serviceName);
    const module = NameForms.of(moduleName);
    const root = `apps/${service.kebab}`;
    if (!(await this.writer.exists(`${root}/project.json`))) {
      throw new GeneratorError(
        GeneratorErrorReason.MissingService,
        `The service ${service.kebab} does not exist in backend/apps`,
      );
    }
    const edits = [
      await this.rangeEdit(
        `${root}/src/shared/constants/migration-ranges.constants.ts`,
        module,
      ),
      await this.definitionEdit(
        `${root}/src/${service.kebab}.service.ts`,
        module,
      ),
      await this.rootModuleEdit(
        `${root}/src/${service.kebab}-service.module.ts`,
        module,
      ),
    ];
    const templates = await this.templates.load(ModuleGenerator.KIND);
    await this.writer.writeNew(
      templates.map((template) => ({
        path: this.renderer.path(template.path, module, service),
        content: this.renderer.render(template.content, module, service),
      })),
    );
    for (const edit of edits) {
      await this.writer.overwrite(edit);
    }
  }

  private async rangeEdit(
    path: string,
    module: NameForms,
  ): Promise<{ path: string; content: string }> {
    const text = await this.writer.read(path);
    const used = [...text.matchAll(ModuleGenerator.RANGE_VALUE)].map((match) =>
      Number((match[1] ?? '').replaceAll('_', '')),
    );
    const next =
      used.length === 0
        ? ModuleGenerator.FIRST_RANGE
        : Math.max(...used) + ModuleGenerator.RANGE_STEP;
    const content = new MarkedFile(path, text)
      .insertBefore(
        'modules',
        `${module.pascal} = ${ModuleGenerator.grouped(next)},`,
      )
      .content();
    return { path, content };
  }

  private async definitionEdit(
    path: string,
    module: NameForms,
  ): Promise<{ path: string; content: string }> {
    const content = new MarkedFile(path, await this.writer.read(path))
      .insertBefore('modules:imports', ModuleGenerator.importOf(module))
      .insertBefore('modules', `...${module.pascal}Module.shardMigrations,`)
      .content();
    return { path, content };
  }

  private async rootModuleEdit(
    path: string,
    module: NameForms,
  ): Promise<{ path: string; content: string }> {
    const content = new MarkedFile(path, await this.writer.read(path))
      .insertBefore('modules:imports', ModuleGenerator.importOf(module))
      .insertBefore(
        'modules:manifests',
        `${module.pascal}Module.tenantMoveManifest,`,
      )
      .insertBefore('modules', `${module.pascal}Module,`)
      .content();
    return { path, content };
  }

  private static importOf(module: NameForms): string {
    return `import { ${module.pascal}Module } from './modules/${module.kebab}/${module.kebab}.module.js';`;
  }

  /** `1797000100000` as `1_797_000_100_000`, the way blocks are written by hand. */
  private static grouped(value: number): string {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '_');
  }
}
