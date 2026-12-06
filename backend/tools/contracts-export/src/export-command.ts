import { ArtifactWriter } from './artifact-writer.ts';
import type { ArtifactRenderer } from './artifact-renderer.ts';
import { CheckMode } from './check-mode.ts';
import type { ContractExporter } from './contract-exporter.ts';
import {
  ExitCode,
  ExportCommandName,
  ExportScope,
} from './export-constants.ts';
import type { ExportMode } from './export-mode.ts';
import type { FileSystem } from './file-system.ts';
import type { Output } from './output.ts';
import { WriteMode } from './write-mode.ts';

const USAGE =
  'Usage: contracts-export <export|check|topology-export|topology-check|openapi|compat --base=<revision>>';

/** Parses the subcommand, chooses mode and scope and returns the exit code. */
export class ExportCommand {
  constructor(
    private readonly exporter: ContractExporter,
    private readonly renderer: ArtifactRenderer,
    private readonly fileSystem: FileSystem,
    private readonly output: Output,
  ) {}

  /**
   * Runs the export from its command-line arguments.
   * @param args Arguments without the node and script paths.
   * @returns The exit code.
   */
  async run(args: readonly string[]): Promise<ExitCode> {
    const selection = this.selectionOf(args[0]);
    if (selection === null) {
      this.output.error(USAGE);
      return ExitCode.Usage;
    }
    const report = await this.exporter.run(
      selection.scope,
      new ArtifactWriter(this.renderer, selection.mode),
    );
    for (const line of report.lines) {
      if (report.ok) {
        this.output.info(line);
      } else {
        this.output.error(line);
      }
    }
    return report.ok ? ExitCode.Success : ExitCode.Failure;
  }

  private selectionOf(
    name: string | undefined,
  ): { readonly mode: ExportMode; readonly scope: ExportScope } | null {
    switch (name) {
      case ExportCommandName.Export:
        return {
          mode: new WriteMode(this.fileSystem),
          scope: ExportScope.All,
        };
      case ExportCommandName.Check:
        return {
          mode: new CheckMode(this.fileSystem),
          scope: ExportScope.All,
        };
      case ExportCommandName.TopologyExport:
        return {
          mode: new WriteMode(this.fileSystem),
          scope: ExportScope.TopologyOnly,
        };
      case ExportCommandName.TopologyCheck:
        return {
          mode: new CheckMode(this.fileSystem),
          scope: ExportScope.TopologyOnly,
        };
      case ExportCommandName.OpenApi:
        return {
          mode: new WriteMode(this.fileSystem),
          scope: ExportScope.OpenApiOnly,
        };
      default:
        return null;
    }
  }
}
