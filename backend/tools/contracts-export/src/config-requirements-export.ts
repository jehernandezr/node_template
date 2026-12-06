import type { ConfigRequirementsExportBuilder } from './config-requirements-export-builder.ts';
import type { JsonObject } from './json.type.ts';
import type { ServiceConfigSource } from './service-config-source.ts';

/** The configuration requirements artifact: the schemas of the applications, read and turned into its JSON. */
export class ConfigRequirementsExport {
  constructor(
    private readonly source: ServiceConfigSource,
    private readonly builder: ConfigRequirementsExportBuilder,
  ) {}

  /**
   * Loads the schema of each service with an application and builds the artifact.
   * @param services Names of every service with a contract.
   * @returns The JSON value of `config-requirements.json`.
   */
  async build(services: readonly string[]): Promise<JsonObject> {
    return this.builder.build(await this.source.load(services));
  }
}
