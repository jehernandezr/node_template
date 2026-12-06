import type { GeneratedFileWriter } from './generated-file-writer.ts';
import { GeneratorError, GeneratorErrorReason } from './generator-error.ts';
import { MarkedFile } from './marked-file.ts';
import { NameForms } from './name-forms.ts';
import type { TemplateRenderer } from './template-renderer.ts';
import type { TemplateSource } from './template-source.ts';

/**
 * Adds a module to a generated service: its layers, its facade with a fake, its migrations block and, at the
 * `// generated:modules` markers, the module in `<service>-service.module.ts` with its tenant move manifest and
 * its shard migrations in `<service>.service.ts`. A service whose root module has no manifest list, such as
 * `identity`, keeps it in its `tenant-moves` module, and the manifest goes there.
 */
export class ModuleGenerator {
  static readonly KIND = 'module';
  /** First migrations block of a service without modules: after the platform and identity ones. */
  static readonly FIRST_RANGE = 1_797_000_100_000;
  static readonly RANGE_STEP = 100_000;
  private static readonly RANGE_VALUE = /=\s*([\d_]+)\s*,/g;
  private static readonly MANIFESTS = 'modules:manifests';
  private static readonly TENANT_MOVES_MODULE =
    'modules/tenant-moves/tenant-moves.module.ts';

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
      ...(await this.compositionEdits(`${root}/src`, service, module)),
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
      .insertBefore(
        'modules:imports',
        ModuleGenerator.importOf(module, './modules'),
      )
      .insertBefore('modules', `...${module.pascal}Module.shardMigrations,`)
      .content();
    return { path, content };
  }

  private async compositionEdits(
    src: string,
    service: NameForms,
    module: NameForms,
  ): Promise<{ path: string; content: string }[]> {
    const path = `${src}/${service.kebab}-service.module.ts`;
    const manifest = `${module.pascal}Module.tenantMoveManifest,`;
    const rootModule = new MarkedFile(path, await this.writer.read(path))
      .insertBefore(
        'modules:imports',
        ModuleGenerator.importOf(module, './modules'),
      )
      .insertBefore('modules', `${module.pascal}Module,`);
    const holderPath = `${src}/${ModuleGenerator.TENANT_MOVES_MODULE}`;
    if (
      rootModule.has(ModuleGenerator.MANIFESTS) ||
      !(await this.writer.exists(holderPath))
    ) {
      rootModule.insertBefore(ModuleGenerator.MANIFESTS, manifest);
      return [{ path, content: rootModule.content() }];
    }
    const holder = new MarkedFile(
      holderPath,
      await this.writer.read(holderPath),
    )
      .insertBefore('modules:imports', ModuleGenerator.importOf(module, '..'))
      .insertBefore(ModuleGenerator.MANIFESTS, manifest);
    return [
      { path, content: rootModule.content() },
      { path: holderPath, content: holder.content() },
    ];
  }

  private static importOf(module: NameForms, modulesDir: string): string {
    return `import { ${module.pascal}Module } from '${modulesDir}/${module.kebab}/${module.kebab}.module.ts';`;
  }

  /** `1797000100000` as `1_797_000_100_000`, the way blocks are written by hand. */
  private static grouped(value: number): string {
    return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '_');
  }
}
