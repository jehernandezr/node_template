import type { Artifact, ExportReport } from './artifact.type.ts';
import type { ArtifactRenderer } from './artifact-renderer.ts';
import type { ExportMode } from './export-mode.ts';

/** Formats each artifact and hands it to the mode, which decides whether to write or compare it. */
export class ArtifactWriter {
  constructor(
    private readonly renderer: ArtifactRenderer,
    private readonly mode: ExportMode,
  ) {}

  /**
   * Writes or checks every artifact through the export mode.
   * @param artifacts Artifacts to write.
   * @returns What was written or found stale.
   */
  async write(artifacts: readonly Artifact[]): Promise<ExportReport> {
    for (const artifact of artifacts) {
      const content = await this.renderer.render(artifact.path, artifact.value);
      await this.mode.apply(artifact.path, content);
    }
    return this.mode.report();
  }
}
