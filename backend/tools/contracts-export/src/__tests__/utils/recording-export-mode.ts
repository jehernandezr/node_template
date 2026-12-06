import type { ExportReport } from '../../artifact.type.ts';
import { ExportMode } from '../../export-mode.ts';

/** Mode that only stores each call, in order, to check what it received. */
export class RecordingExportMode extends ExportMode {
  readonly applied: { readonly path: string; readonly content: string }[] = [];

  override apply(path: string, content: string): Promise<void> {
    this.applied.push({ path, content });
    return Promise.resolve();
  }

  override report(): ExportReport {
    return { ok: true, lines: this.applied.map((call) => call.path) };
  }
}
