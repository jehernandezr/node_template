import type { Acceptance } from '../domain/acceptance.ts';

/** Where the evidence PDF of an acceptance is kept, locked against deletion. */
export abstract class EvidenceArchive {
  /**
   * Stores the evidence PDF of an acceptance; storing it again for the same acceptance gives the same file.
   * @param acceptance The acceptance it proves.
   * @param pdf The PDF bytes.
   * @returns The id of the stored file.
   */
  abstract store(acceptance: Acceptance, pdf: Uint8Array): Promise<string>;
}
