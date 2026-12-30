import type { DynamicModule, Type } from '@nestjs/common';
import { ConfigModule } from '@platform/config/nest';
import { z } from 'zod';
import { ExportError } from './export-error.ts';
import type { ExportPaths } from './export-paths.ts';
import type { FileSystem } from './file-system.ts';
import type { ModuleLoader } from './module-loader.ts';
import { ServiceConfigSource } from './service-config-source.ts';

/**
 * Reads the configuration schemas of each service from the `ServiceDefinition` its application exports from
 * `apps/<service>/src/<service>.service.ts`: its own schema, then every section its root module validates with
 * `ConfigModule.forFeature`, such as the AI section of a service that mounts `AiModule`. A contract without an
 * application, such as `platform`, has none.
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
  ): Promise<ReadonlyMap<string, readonly z.ZodType[]>> {
    const apps = new Set(
      await this.fileSystem.listDirectories(this.paths.appsDir),
    );
    const schemas = new Map<string, readonly z.ZodType[]>();
    for (const service of services.filter((name) => apps.has(name))) {
      schemas.set(service, await this.schemasOf(service));
    }
    return schemas;
  }

  private async schemasOf(service: string): Promise<readonly z.ZodType[]> {
    const file = this.paths.serviceDefinitionOf(service);
    if (!(await this.fileSystem.exists(file))) {
      throw ExportError.forService(
        service,
        `its application must export its ServiceDefinition from ${file}`,
      );
    }
    const definitions = Object.values(
      await this.moduleLoader.load(file),
    ).flatMap((value) => {
      const definition = value as {
        name?: unknown;
        configSchema?: unknown;
        rootModule?: unknown;
      } | null;
      return typeof definition === 'object' &&
        definition !== null &&
        definition.name === service &&
        definition.configSchema instanceof z.ZodType
        ? [
            {
              configSchema: definition.configSchema,
              rootModule: definition.rootModule,
            },
          ]
        : [];
    });
    const definition = definitions[0];
    if (definitions.length !== 1 || definition === undefined) {
      throw ExportError.forService(
        service,
        `${file} must export exactly one ServiceDefinition named ${service}`,
      );
    }
    const mounted =
      typeof definition.rootModule === 'function'
        ? ConfigModule.sectionsMountedBy(
            definition.rootModule as Type | DynamicModule,
          )
        : [];
    return [
      definition.configSchema,
      ...mounted.map((section) => section.schema as z.ZodType),
    ];
  }
}
