import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `ledger_accounts`: the chart of the tenant's book, one row per account code. */
@Entity({ name: 'ledger_accounts' })
@Index('ledger_accounts_tenant_code_key', ['tenantId', 'code'], {
  unique: true,
})
export class LedgerAccountEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 40, name: 'code', nullable: false })
  code!: string;

  @Column({ type: 'varchar', length: 120, name: 'name', nullable: false })
  name!: string;

  @Column({ type: 'varchar', length: 6, name: 'normal_side', nullable: false })
  normalSide!: string;

  @Column({ type: 'varchar', length: 3, name: 'currency', nullable: false })
  currency!: string;
}
