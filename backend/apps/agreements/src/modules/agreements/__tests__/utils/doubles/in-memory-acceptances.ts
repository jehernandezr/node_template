import type { Acceptance } from '../../../domain/acceptance.ts';

/** The acceptance rows of one table, shared by the routed views of a store double. */
export class InMemoryAcceptances {
  readonly rows: Acceptance[] = [];

  /**
   * The rows that match, newest first.
   * @param match Row filter.
   * @returns The rows.
   */
  where(match: (acceptance: Acceptance) => boolean): readonly Acceptance[] {
    return this.rows
      .filter(match)
      .sort((a, b) => b.acceptedAt.getTime() - a.acceptedAt.getTime());
  }

  /**
   * Sets `revokedAt` on a row that matches.
   * @param match Row filter.
   * @param at Instant.
   */
  revoke(match: (acceptance: Acceptance) => boolean, at: Date): void {
    const index = this.rows.findIndex(match);
    const row = this.rows[index];
    if (row !== undefined) {
      this.rows[index] = { ...row, revokedAt: at };
    }
  }

  /**
   * Sets `evidenceFileId` on a row that matches.
   * @param match Row filter.
   * @param fileId The PDF in files.
   */
  attachEvidence(
    match: (acceptance: Acceptance) => boolean,
    fileId: string,
  ): void {
    const index = this.rows.findIndex(match);
    const row = this.rows[index];
    if (row !== undefined) {
      this.rows[index] = { ...row, evidenceFileId: fileId };
    }
  }
}
