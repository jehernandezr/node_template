import { AppCalleesDiscovery } from './app-callees-discovery.js';
import { AppConfigSchemaDiscovery } from './app-config-schema-discovery.js';
import { AsyncApiBuilder } from './async-api-builder.js';
import { CompatCommand } from './compat-command.js';
import { ConsoleOutput } from './console-output.js';
import { ConfigRequirementsExport } from './config-requirements-export.js';
import { ConfigRequirementsExportBuilder } from './config-requirements-export-builder.js';
import { ContractCompatibility } from './contract-compatibility.js';
import { ContractExporter } from './contract-exporter.js';
import { ContractSnapshotLoader } from './contract-snapshot-loader.js';
import { ContractsDiscovery } from './contracts-discovery.js';
import { DatabaseConfigExportBuilder } from './database-config-export-builder.js';
import { DEPLOYED_CONFIG_SECTIONS } from './deployed-config-sections.js';
import { ExportCommand } from './export-command.js';
import { ExitCode, ExportCommandName } from './export-constants.js';
import { ExportPaths } from './export-paths.js';
import { GitRevisionTrees } from './git-revision-trees.js';
import { GlobalUniquenessChecker } from './global-uniqueness-checker.js';
import { NodeFileSystem } from './node-file-system.js';
import { NodeModuleLoader } from './node-module-loader.js';
import { OpenApiBuilder } from './open-api-builder.js';
import { PrettierArtifactRenderer } from './prettier-artifact-renderer.js';
import { SchemaExportBuilder } from './schema-export-builder.js';
import { SchemaOwnership } from './schema-ownership.js';
import { TopologyBuilder } from './topology-builder.js';
import { WorkingSourceTree } from './working-source-tree.js';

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
