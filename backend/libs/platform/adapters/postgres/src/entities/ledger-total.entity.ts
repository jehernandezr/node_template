import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `ledger_daily_totals`: the debits and credits of each account per value date; a balance sums its days. */
@Entity({ name: 'ledger_daily_totals' })
@Index(
  'ledger_daily_totals_tenant_account_day_key',
  ['tenantId', 'accountCode', 'day'],
  { unique: true },
)
export class LedgerTotalEntity extends AuditedEntity {
  @Column({
    type: 'varchar',
    length: 40,
    name: 'account_code',
    nullable: false,
  })
  accountCode!: string;

  @Column({ type: 'date', name: 'day', nullable: false })
  day!: string;

  @Column({ type: 'bigint', name: 'debit_minor', nullable: false })
  debitMinor!: string;

  @Column({ type: 'bigint', name: 'credit_minor', nullable: false })
  creditMinor!: string;
}
