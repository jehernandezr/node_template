import { AppCalleesDiscovery } from './app-callees-discovery.ts';
import { AppConfigSchemaDiscovery } from './app-config-schema-discovery.ts';
import { AsyncApiBuilder } from './async-api-builder.ts';
import { CompatCommand } from './compat-command.ts';
import { ConsoleOutput } from './console-output.ts';
import { ConfigRequirementsExport } from './config-requirements-export.ts';
import { ConfigRequirementsExportBuilder } from './config-requirements-export-builder.ts';
import { ContractCompatibility } from './contract-compatibility.ts';
import { ContractExporter } from './contract-exporter.ts';
import { ContractSnapshotLoader } from './contract-snapshot-loader.ts';
import { ContractsDiscovery } from './contracts-discovery.ts';
import { DatabaseConfigExportBuilder } from './database-config-export-builder.ts';
import { ExportCommand } from './export-command.ts';
import { ExitCode, ExportCommandName } from './export-constants.ts';
import { ExportPaths } from './export-paths.ts';
import { GitRevisionTrees } from './git-revision-trees.ts';
import { GlobalUniquenessChecker } from './global-uniqueness-checker.ts';
import { NodeFileSystem } from './node-file-system.ts';
import { NodeModuleLoader } from './node-module-loader.ts';
import { OpenApiBuilder } from './open-api-builder.ts';
import { PrettierArtifactRenderer } from './prettier-artifact-renderer.ts';
import { SchemaExportBuilder } from './schema-export-builder.ts';
import { SchemaOwnership } from './schema-ownership.ts';
import { TopologyBuilder } from './topology-builder.ts';
import { WorkingSourceTree } from './working-source-tree.ts';
import { AwsConfig, LongJobTasksConfig } from '@platform/adapters-aws';
import { ValkeyConfig } from '@platform/adapters-valkey';
import { AuthConfig } from '@platform/auth';
import { type ConfigSection, ServiceConfig } from '@platform/config';
import { HttpConfig } from '@platform/http';
import { LoggingConfig, TelemetryConfig } from '@platform/observability';
import { DatabaseConfig } from '@platform/persistence/config';
import {
  RegionsConfig,
  ShardDeclarationConfig,
  TenantWritesConfig,
} from '@platform/service';

/**
 * The configuration sections every deployed service validates besides its own schema: those the platform runtime
 * loads with the AWS and Valkey adapters, including the ECS task of heavy long jobs, the HTTP and observability
 * sections, the authentication every API uses and the shard declaration of the migrate task.
 */
export const DEPLOYED_CONFIG_SECTIONS: readonly ConfigSection<unknown>[] =
  Object.freeze([
    ServiceConfig,
    AwsConfig,
    LongJobTasksConfig,
    ValkeyConfig,
    DatabaseConfig,
    RegionsConfig,
    TenantWritesConfig,
    ShardDeclarationConfig,
    HttpConfig,
    LoggingConfig,
    TelemetryConfig,
    AuthConfig,
  ] as ConfigSection<unknown>[]);

/** Command line entry point: assembles the pieces and runs the subcommand. */
async function main(args: readonly string[]): Promise<ExitCode> {
  const paths = new ExportPaths(process.cwd());
  const fileSystem = new NodeFileSystem();
  if (args[0] === ExportCommandName.Compat) {
    return new CompatCommand(
      new ContractSnapshotLoader(),
      new ContractCompatibility(),
      new WorkingSourceTree(fileSystem, process.cwd()),
      new GitRevisionTrees(process.cwd()),
      new ConsoleOutput(),
    ).run(args.slice(1));
  }
  const ownership = new SchemaOwnership();
  const uniqueness = new GlobalUniquenessChecker();
  const topology = new TopologyBuilder(uniqueness);
  const moduleLoader = new NodeModuleLoader();
  const exporter = new ContractExporter(
    new ContractsDiscovery(paths, fileSystem, moduleLoader),
    new SchemaExportBuilder(ownership, uniqueness),
    topology,
    new AsyncApiBuilder(ownership, topology),
    new OpenApiBuilder(),
    paths,
    new DatabaseConfigExportBuilder(),
    new AppCalleesDiscovery(paths, fileSystem, moduleLoader),
    new ConfigRequirementsExport(
      new AppConfigSchemaDiscovery(paths, fileSystem, moduleLoader),
      new ConfigRequirementsExportBuilder(DEPLOYED_CONFIG_SECTIONS),
    ),
  );
  const command = new ExportCommand(
    exporter,
    new PrettierArtifactRenderer(),
    fileSystem,
    new ConsoleOutput(),
  );
  return command.run(args);
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    console.error(error);
    process.exitCode = ExitCode.Failure;
  },
);
