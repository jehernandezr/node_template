import { z } from 'zod';
import { ExportError } from './export-error.ts';
import type { ExportPaths } from './export-paths.ts';
import type { FileSystem } from './file-system.ts';
import type { ModuleLoader } from './module-loader.ts';
import { ServiceConfigSource } from './service-config-source.ts';

/**
 * Reads the configuration schema of each service from the `ServiceDefinition` its application exports from
 * `apps/<service>/src/<service>.service.ts`. A contract without an application, such as `platform`, has none.
 */
export class AppConfigSchemaDiscovery extends ServiceConfigSource {
  constructor(
    private readonly paths: ExportPaths,
    private readonly fileSystem: FileSystem,
    private readonly moduleLoader: ModuleLoader,
  ) {
    super();
  }

  override async load(
    services: readonly string[],
  ): Promise<ReadonlyMap<string, z.ZodType>> {
    const apps = new Set(
      await this.fileSystem.listDirectories(this.paths.appsDir),
    );
    const schemas = new Map<string, z.ZodType>();
    for (const service of services.filter((name) => apps.has(name))) {
      schemas.set(service, await this.schemaOf(service));
    }
    return schemas;
  }

  private async schemaOf(service: string): Promise<z.ZodType> {
    const file = this.paths.serviceDefinitionOf(service);
    if (!(await this.fileSystem.exists(file))) {
      throw ExportError.forService(
        service,
        `its application must export its ServiceDefinition from ${file}`,
      );
    }
    const schemas = Object.values(await this.moduleLoader.load(file)).flatMap(
      (value) => {
        const definition = value as {
          name?: unknown;
          configSchema?: unknown;
        } | null;
        return typeof definition === 'object' &&
          definition !== null &&
          definition.name === service &&
          definition.configSchema instanceof z.ZodType
          ? [definition.configSchema]
          : [];
      },
    );
    if (schemas.length !== 1) {
      throw ExportError.forService(
        service,
        `${file} must export exactly one ServiceDefinition named ${service}`,
      );
    }
    return schemas[0] as z.ZodType;
  }
}
