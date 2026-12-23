import type { ScreeningVerdict } from './screening-verdict.enum.ts';
import type { WatchlistKind } from './watchlist-kind.enum.ts';

/** A person or company to screen. The optional fields narrow the matches: a different birth date rules an entry out. */
export interface ScreeningSubject {
  readonly name: string;
  readonly documentNumber: string | null;
  readonly birthDate: string | null;
  readonly country: string | null;
}

/** One entry of a sanctions or PEP list, with every name it is known by. */
export interface WatchlistEntry {
  readonly id: string;
  readonly list: string;
  readonly kind: WatchlistKind;
  readonly names: readonly string[];
  readonly documentNumbers: readonly string[];
  readonly birthDate: string | null;
  readonly countries: readonly string[];
}

/** An entry that resembles the subject, how much (0 to 1) and whether a document number is the same. */
export interface ScreeningMatch {
  readonly entry: WatchlistEntry;
  readonly matchedName: string;
  readonly score: number;
  readonly documentMatch: boolean;
}

/** The verdict of a screening and the matches it rests on, best first. */
export interface ScreeningResult {
  readonly verdict: ScreeningVerdict;
  readonly matches: readonly ScreeningMatch[];
  readonly screenedAt: Date;
}
