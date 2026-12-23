import type { WatchlistEntry } from '../../../screening/screening-types.ts';
import { WatchlistKind } from '../../../screening/watchlist-kind.enum.ts';

/** Watchlist entries for tests: a sanctioned person with an alias, a sanctioned company and a domestic PEP. */
export class WatchlistSamples {
  /**
   * The sample entries.
   * @returns A sanctioned person, a sanctioned company and a PEP.
   */
  static entries(): {
    readonly person: WatchlistEntry;
    readonly company: WatchlistEntry;
    readonly pep: WatchlistEntry;
    readonly all: readonly WatchlistEntry[];
  } {
    const person: WatchlistEntry = {
      id: 'sdn-1001',
      list: 'ofac-sdn',
      kind: WatchlistKind.Sanctions,
      names: ['Ramiro Alfonso Quintero Bustamante', 'Ramiro A. Quintero'],
      documentNumbers: ['79.123.456'],
      birthDate: '1971-03-14',
      countries: ['CO'],
    };
    const company: WatchlistEntry = {
      id: 'sdn-2002',
      list: 'ofac-sdn',
      kind: WatchlistKind.Sanctions,
      names: ['Andean Pacific Holdings S.A.S.'],
      documentNumbers: ['900.555.111-3'],
      birthDate: null,
      countries: ['CO', 'PA'],
    };
    const pep: WatchlistEntry = {
      id: 'pep-3003',
      list: 'co-pep',
      kind: WatchlistKind.Pep,
      names: ['María Fernanda Ospina Restrepo'],
      documentNumbers: [],
      birthDate: '1980-11-02',
      countries: ['CO'],
    };
    return { person, company, pep, all: [person, company, pep] };
  }
}
