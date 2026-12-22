import type { Acceptance } from '../domain/acceptance.ts';

/** The acceptances of one subject, person or tenant, in the shard that holds them. */
export abstract class AcceptanceStore {
  /**
   * Every acceptance of the subject, newest first.
   * @returns The acceptances, withdrawn ones included.
   */
  abstract list(): Promise<readonly Acceptance[]>;

  /**
   * Stores an acceptance.
   * @param acceptance New acceptance.
   */
  abstract add(acceptance: Acceptance): Promise<void>;

  /**
   * Marks an acceptance as withdrawn.
   * @param acceptanceId Acceptance.
   * @param at Instant of the withdrawal.
   */
  abstract revoke(acceptanceId: string, at: Date): Promise<void>;

  /**
   * Records the evidence PDF files stored for an acceptance.
   * @param acceptanceId Acceptance.
   * @param fileId The PDF in files.
   */
  abstract attachEvidence(acceptanceId: string, fileId: string): Promise<void>;
}
