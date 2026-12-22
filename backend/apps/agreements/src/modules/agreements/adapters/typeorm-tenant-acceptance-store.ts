import { Injectable } from '@nestjs/common';
import { AgreementSubject } from '@contracts/agreements';
import { RepositoryKit, TenantIsolatedRepository } from '@platform/persistence';
import type { Acceptance } from '../domain/acceptance.ts';
import { TenantAcceptanceStore } from '../ports/tenant-acceptance-store.ts';
import { AcceptanceRows } from './acceptance-rows.ts';
import { TenantAcceptanceEntity } from './entities/tenant-acceptance.entity.ts';

/** `TenantAcceptanceStore` over `tenant_acceptances` in the tenant's shard, under its row security. */
@Injectable()
export class TypeOrmTenantAcceptanceStore
  extends TenantIsolatedRepository
  implements TenantAcceptanceStore
{
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async list(): Promise<readonly Acceptance[]> {
    const rows = await this.read((manager) =>
      manager.find(TenantAcceptanceEntity, {
        where: { tenantId: this.tenantId() },
        order: { acceptedAt: 'DESC' },
      }),
    );
    return rows.map((row) =>
      AcceptanceRows.acceptanceOf(row, AgreementSubject.Tenant),
    );
  }

  async add(acceptance: Acceptance): Promise<void> {
    await this.write((manager) =>
      manager.insert(TenantAcceptanceEntity, AcceptanceRows.rowOf(acceptance)),
    );
  }

  async revoke(acceptanceId: string, at: Date): Promise<void> {
    await this.write((manager) =>
      manager.update(
        TenantAcceptanceEntity,
        { id: acceptanceId, tenantId: this.tenantId() },
        { revokedAt: at },
      ),
    );
  }

  async attachEvidence(acceptanceId: string, fileId: string): Promise<void> {
    await this.write((manager) =>
      manager.update(
        TenantAcceptanceEntity,
        { id: acceptanceId, tenantId: this.tenantId() },
        { evidenceFileId: fileId },
      ),
    );
  }
}
