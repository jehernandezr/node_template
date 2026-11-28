import { ExportError } from './export-error.js';
import type { ExportPaths } from './export-paths.js';
import type { FileSystem } from './file-system.js';
import type { ModuleLoader } from './module-loader.js';
import { ServiceCalleesSource } from './service-callees-source.js';

/**
 * Reads the callees of each service from `apps/<service>/src/shared/constants/<service>-callees.constants.ts`, the
 * list the application passes to `SignedInternalHttp`. A service with an application must have that file and export
 * exactly one list of service names from it; a contract without an application, such as `platform`, has none.
 */
export class AppCalleesDiscovery extends ServiceCalleesSource {
  constructor(
    private readonly paths: ExportPaths,
    private readonly fileSystem: FileSystem,
    private readonly moduleLoader: ModuleLoader,
  ) {
    super();
  }

  override async load(
    services: readonly string[],
  ): Promise<ReadonlyMap<string, readonly string[]>> {
    const apps = new Set(
      await this.fileSystem.listDirectories(this.paths.appsDir),
    );
    const callees = new Map<string, readonly string[]>();
    for (const service of services.filter((name) => apps.has(name))) {
      callees.set(service, await this.calleesOf(service));
    }
    return callees;
  }

  private async calleesOf(service: string): Promise<readonly string[]> {
    const file = this.paths.calleesOf(service);
    if (!(await this.fileSystem.exists(file))) {
      throw ExportError.forService(
        service,
        `its application must declare the services it calls in ${file}`,
      );
    }
    const lists = Object.values(await this.moduleLoader.load(file)).filter(
      (value): value is readonly string[] =>
        Array.isArray(value) &&
        value.every((entry) => typeof entry === 'string'),
    );
    if (lists.length !== 1) {
      throw ExportError.forService(
        service,
        `${file} must export exactly one list of service names`,
      );
    }
    return lists[0] ?? [];
  }
}
