import type { ScreeningMatch, ScreeningSubject } from './screening-types.ts';

/**
 * Port to a sanctions and PEP screening provider. It returns every entry that resembles the subject with a score; the
 * verdict is `SubjectScreening`'s, so all providers share one threshold.
 */
export abstract class ScreeningProvider {
  /**
   * Finds the entries that resemble the subject.
   * @param subject The person or company, already validated.
   * @returns The matches with a score of 0.8 or more, in any order.
   * @throws ComplianceError `PROVIDER_UNAVAILABLE` when the provider does not answer.
   */
  abstract screen(
    subject: ScreeningSubject,
  ): Promise<readonly ScreeningMatch[]>;
}
