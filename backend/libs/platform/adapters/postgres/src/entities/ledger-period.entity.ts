import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `ledger_periods`: the last closed day of the tenant's book. */
@Entity({ name: 'ledger_periods' })
@Index('ledger_periods_tenant_key', ['tenantId'], { unique: true })
export class LedgerPeriodEntity extends AuditedEntity {
  @Column({ type: 'date', name: 'closed_through', nullable: false })
  closedThrough!: string;
}
