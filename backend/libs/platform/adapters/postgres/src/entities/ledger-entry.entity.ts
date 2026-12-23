import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `ledger_entries`: the journal of the tenant's book; only `reversed_by` is ever set after the insert. */
@Entity({ name: 'ledger_entries' })
@Index('ledger_entries_tenant_value_date_idx', ['tenantId', 'valueDate'])
@Index('ledger_entries_tenant_reversal_of_key', ['tenantId', 'reversalOf'], {
  unique: true,
  where: '"reversal_of" IS NOT NULL',
})
export class LedgerEntryEntity extends AuditedEntity {
  @Column({ type: 'date', name: 'value_date', nullable: false })
  valueDate!: string;

  @Column({
    type: 'varchar',
    length: 200,
    name: 'description',
    nullable: false,
  })
  description!: string;

  @Column({ type: 'varchar', length: 100, name: 'reference', nullable: true })
  reference!: string | null;

  @Column({ type: 'uuid', name: 'reversal_of', nullable: true })
  reversalOf!: string | null;

  @Column({ type: 'uuid', name: 'reversed_by', nullable: true })
  reversedBy!: string | null;

  @Column({ type: 'timestamptz', name: 'posted_at', nullable: false })
  postedAt!: Date;
}
