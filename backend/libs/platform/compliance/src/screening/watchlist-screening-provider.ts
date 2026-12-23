import { NameMatcher } from './name-matcher.ts';
import { ScreeningProvider } from './screening-provider.ts';
import type {
  ScreeningMatch,
  ScreeningSubject,
  WatchlistEntry,
} from './screening-types.ts';

/**
 * `ScreeningProvider` over lists the service holds itself, such as the OFAC, UN and local PEP files it downloads, and
 * the adapter of local runs and tests. A document number that is the same is a match whatever the name; otherwise each
 * name of the entry is scored with `NameMatcher`, and an entry born on another date is left out.
 */
export class WatchlistScreeningProvider extends ScreeningProvider {
  static readonly MIN_SCORE = 0.8;

  /**
   * @param entries The entries of every list to screen against.
   */
  constructor(private readonly entries: readonly WatchlistEntry[]) {
    super();
  }

  /**
   * Scores the subject against every entry held in memory.
   * @param subject The person or company, already validated.
   * @returns The entries with the same document number, and those whose best name scores at least `MIN_SCORE` and
   * whose birth date does not differ.
   */
  async screen(subject: ScreeningSubject): Promise<readonly ScreeningMatch[]> {
    const document =
      subject.documentNumber === null
        ? null
        : NameMatcher.documentOf(subject.documentNumber);
    const matches: ScreeningMatch[] = [];
    for (const entry of this.entries) {
      const match = WatchlistScreeningProvider.matchOf(
        subject,
        document,
        entry,
      );
      if (match !== null) {
        matches.push(match);
      }
    }
    return matches;
  }

  private static matchOf(
    subject: ScreeningSubject,
    document: string | null,
    entry: WatchlistEntry,
  ): ScreeningMatch | null {
    const documentMatch =
      document !== null &&
      entry.documentNumbers.some(
        (number) => NameMatcher.documentOf(number) === document,
      );
    let matchedName = entry.names[0] ?? '';
    let score = 0;
    for (const name of entry.names) {
      const candidate = NameMatcher.score(subject.name, name);
      if (candidate > score) {
        score = candidate;
        matchedName = name;
      }
    }
    if (documentMatch) {
      return { entry, matchedName, score: 1, documentMatch };
    }
    const otherBirth =
      subject.birthDate !== null &&
      entry.birthDate !== null &&
      subject.birthDate !== entry.birthDate;
    if (otherBirth || score < WatchlistScreeningProvider.MIN_SCORE) {
      return null;
    }
    return { entry, matchedName, score, documentMatch };
  }
}
