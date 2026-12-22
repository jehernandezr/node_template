import { Agreement } from '../../../domain/agreement.ts';
import type { AgreementVersion } from '../../../domain/agreement-version.ts';
import { AgreementCatalog } from '../../../ports/agreement-catalog.ts';

/** Agreements in a map, restored on each read as the catalog does, so a test never shares an instance. */
export class InMemoryAgreementCatalog extends AgreementCatalog {
  private readonly stored = new Map<string, Agreement>();

  override async all(): Promise<readonly Agreement[]> {
    return [...this.stored.values()]
      .sort((a, b) => a.definition.key.localeCompare(b.definition.key))
      .map((a) => InMemoryAgreementCatalog.copy(a));
  }

  override async byKey(key: string): Promise<Agreement | null> {
    return this.find((a) => a.definition.key === key);
  }

  override async byId(agreementId: string): Promise<Agreement | null> {
    return this.find((a) => a.id === agreementId);
  }

  override async byVersion(versionId: string): Promise<Agreement | null> {
    return this.find((a) => a.versions.some((v) => v.id === versionId));
  }

  override async add(
    agreement: Agreement,
    version: AgreementVersion,
  ): Promise<void> {
    const versions = [
      ...(this.stored.get(agreement.id)?.versions ?? []),
      version,
    ];
    this.stored.set(
      agreement.id,
      Agreement.restore(agreement.id, agreement.definition, versions),
    );
  }

  private find(match: (agreement: Agreement) => boolean): Agreement | null {
    const found = [...this.stored.values()].find(match);
    return found === undefined ? null : InMemoryAgreementCatalog.copy(found);
  }

  private static copy(agreement: Agreement): Agreement {
    return Agreement.restore(
      agreement.id,
      agreement.definition,
      agreement.versions,
    );
  }
}
