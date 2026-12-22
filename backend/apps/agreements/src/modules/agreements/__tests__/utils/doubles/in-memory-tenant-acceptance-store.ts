import type { Acceptance } from '../../../domain/acceptance.ts';
import { TenantAcceptanceStore } from '../../../ports/tenant-acceptance-store.ts';
import { InMemoryAcceptances } from './in-memory-acceptances.ts';

/** `TenantAcceptanceStore` over shared rows; each `forTenant` view sees one tenant's. */
export class InMemoryTenantAcceptanceStore extends TenantAcceptanceStore {
  constructor(
    readonly table = new InMemoryAcceptances(),
    private readonly tenantId: string | null = null,
  ) {
    super();
  }

  override forTenant(tenantId: string): this {
    return new InMemoryTenantAcceptanceStore(this.table, tenantId) as this;
  }

  override async list(): Promise<readonly Acceptance[]> {
    return this.table.where((a) => a.tenantId === this.tenant());
  }

  override async add(acceptance: Acceptance): Promise<void> {
    this.table.rows.push(acceptance);
  }

  override async revoke(acceptanceId: string, at: Date): Promise<void> {
    this.table.revoke(
      (a) => a.id === acceptanceId && a.tenantId === this.tenant(),
      at,
    );
  }

  override async attachEvidence(
    acceptanceId: string,
    fileId: string,
  ): Promise<void> {
    this.table.attachEvidence(
      (a) => a.id === acceptanceId && a.tenantId === this.tenant(),
      fileId,
    );
  }

  private tenant(): string {
    if (this.tenantId === null) {
      throw new Error('forTenant was not called');
    }
    return this.tenantId;
  }
}
