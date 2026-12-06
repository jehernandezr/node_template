import { ReportResultStoreKind } from '../../../shared/enums/report-result-store-kind.enum.ts';
import type { ReportResultStore } from '../ports/report-result-store.ts';

/** Picks the `ReportResultStore` that `REPORTS_RESULT_STORE` asks for among the stores the module built. */
export class ReportResultStoreSelector {
  constructor(private readonly row: ReportResultStore) {}

  /**
   * The store of the configured kind.
   * @param kind Configured store kind.
   * @returns The store to inject.
   */
  select(kind: ReportResultStoreKind): ReportResultStore {
    switch (kind) {
      case ReportResultStoreKind.Row:
        return this.row;
    }
  }
}
