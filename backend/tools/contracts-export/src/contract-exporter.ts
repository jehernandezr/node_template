import type { ArtifactWriter } from './artifact-writer.js';
import type { Artifact, ExportReport } from './artifact.type.js';
import type { AsyncApiBuilder } from './async-api-builder.js';
import type { ConfigRequirementsExport } from './config-requirements-export.js';
import type { OpenApiBuilder } from './open-api-builder.js';
import type { ContractRegistry } from './contract-registry.js';
import type { DatabaseConfigExportBuilder } from './database-config-export-builder.js';
import { ExportScope } from './export-constants.js';
import type { ExportPaths } from './export-paths.js';
import type { SchemaExportBuilder } from './schema-export-builder.js';
import type { ServiceCalleesSource } from './service-callees-source.js';
import type { TopologyBuilder } from './topology-builder.js';

/**
 * Orchestrates the export: loads the contracts and the callees of each application, builds the artifacts for the requested scope and hands them to the
 * writer. The full scope also writes the database configuration keys Terraform checks against and the configuration
 * variables each service requires.
 */
export class ContractExporter {
  constructor(
    private readonly registry: ContractRegistry,
    private readonly schemas: SchemaExportBuilder,
    private readonly topology: TopologyBuilder,
    private readonly asyncApi: AsyncApiBuilder,
    private readonly openApi: OpenApiBuilder,
    private readonly paths: ExportPaths,
    private readonly databaseConfig: DatabaseConfigExportBuilder,
    private readonly callees: ServiceCalleesSource,
    private readonly configRequirements: ConfigRequirementsExport,
  ) {}

  /**
   * Loads the contracts and writes every artifact of the scope.
   * @param scope Services and artifacts to export.
   * @param writer Writer of the artifacts.
   * @returns What was written or found stale.
   */
  async run(scope: ExportScope, writer: ArtifactWriter): Promise<ExportReport> {
    const contracts = await this.registry.load();
    const topology: Artifact = {
      path: this.paths.topology,
      value: this.topology.build(
        contracts,
        await this.callees.load(contracts.map((contract) => contract.service)),
      ),
    };
    if (scope === ExportScope.TopologyOnly) {
      return writer.write([topology]);
    }
    const exported = [...this.schemas.build(contracts)];
    const openApiArtifacts: Artifact[] = exported.map(([service, value]) => ({
      path: this.paths.openApiOf(service),
      value: this.openApi.build(value),
    }));
    if (scope === ExportScope.OpenApiOnly) {
      return writer.write(openApiArtifacts);
    }
    const contractArtifacts: Artifact[] = exported.map(([service, value]) => ({
      path: this.paths.contractExportOf(service),
      value,
    }));
    return writer.write([
      ...contractArtifacts,
      ...openApiArtifacts,
      topology,
      { path: this.paths.asyncApi, value: this.asyncApi.build(contracts) },
      { path: this.paths.databaseConfig, value: this.databaseConfig.build() },
      {
        path: this.paths.configRequirements,
        value: await this.configRequirements.build(
          contracts.map((contract) => contract.service),
        ),
      },
    ]);
  }
}
