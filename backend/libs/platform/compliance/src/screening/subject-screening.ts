import type { Clock } from '@platform/kernel';
import { ComplianceError } from '../errors/compliance-error.ts';
import { NameMatcher } from './name-matcher.ts';
import { ScreeningProvider } from './screening-provider.ts';
import type { ScreeningResult, ScreeningSubject } from './screening-types.ts';
import { ScreeningVerdict } from './screening-verdict.enum.ts';

/**
 * Screens a person or company against the sanctions and PEP lists (SARLAFT due diligence) and gives one verdict for
 * every provider: a match blocks the onboarding or the payment, a possible match goes to a compliance officer, and
 * clear lets it through. The service records the result and the officer's decision.
 */
export class SubjectScreening {
  static readonly MATCH_SCORE = 0.97;
  static readonly REVIEW_SCORE = 0.85;
  static readonly MAX_NAME = 300;
  private static readonly DATE = /^\d{4}-\d{2}-\d{2}$/;
  private static readonly COUNTRY = /^[A-Z]{2}$/;

  constructor(
    private readonly provider: ScreeningProvider,
    private readonly clock: Clock,
  ) {}

  /**
   * Checks a person or company against every list and decides whether they may go on, need a review or are blocked.
   * @param subject Name, and when known the document number, the birth date (`YYYY-MM-DD`) and the ISO country.
   * @returns The verdict and the matches with a score of at least `REVIEW_SCORE`, best first.
   * @throws ComplianceError `INVALID_SUBJECT`, `PROVIDER_UNAVAILABLE`.
   */
  async screen(subject: ScreeningSubject): Promise<ScreeningResult> {
    SubjectScreening.check(subject);
    const matches = (await this.provider.screen(subject))
      .filter(
        (match) =>
          match.documentMatch || match.score >= SubjectScreening.REVIEW_SCORE,
      )
      .sort(
        (a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id),
      );
    const verdict = matches.some(
      (match) =>
        match.documentMatch || match.score >= SubjectScreening.MATCH_SCORE,
    )
      ? ScreeningVerdict.Match
      : matches.length > 0
        ? ScreeningVerdict.PossibleMatch
        : ScreeningVerdict.Clear;
    return { verdict, matches, screenedAt: this.clock.now() };
  }

  private static check(subject: ScreeningSubject): void {
    const words = NameMatcher.wordsOf(subject.name);
    if (words.length === 0 || subject.name.length > SubjectScreening.MAX_NAME) {
      throw ComplianceError.invalidSubject(
        `the name has letters and up to ${SubjectScreening.MAX_NAME} characters`,
      );
    }
    if (
      subject.birthDate !== null &&
      !SubjectScreening.DATE.test(subject.birthDate)
    ) {
      throw ComplianceError.invalidSubject('the birth date is YYYY-MM-DD');
    }
    if (
      subject.country !== null &&
      !SubjectScreening.COUNTRY.test(subject.country)
    ) {
      throw ComplianceError.invalidSubject(
        'the country is an ISO 3166-1 alpha-2 code',
      );
    }
    if (
      subject.documentNumber !== null &&
      NameMatcher.documentOf(subject.documentNumber).length === 0
    ) {
      throw ComplianceError.invalidSubject(
        'the document number has letters or digits',
      );
    }
  }
}
