import type { Acceptance } from '../../../domain/acceptance.ts';
import { EvidenceArchive } from '../../../ports/evidence-archive.ts';

/** `EvidenceArchive` that keeps each PDF by acceptance and names its file after it. */
export class RecordingEvidenceArchive extends EvidenceArchive {
  readonly stored = new Map<string, Uint8Array>();

  override async store(
    acceptance: Acceptance,
    pdf: Uint8Array,
  ): Promise<string> {
    this.stored.set(acceptance.id, pdf);
    return RecordingEvidenceArchive.fileOf(acceptance.id);
  }

  /**
   * The file id the double gives the evidence of an acceptance.
   * @param acceptanceId Acceptance.
   * @returns Its file id.
   */
  static fileOf(acceptanceId: string): string {
    return `evidence-of-${acceptanceId}`;
  }
}
