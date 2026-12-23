import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `ledger_lines`: the lines of each journal entry, in order. */
@Entity({ name: 'ledger_lines' })
@Index('ledger_lines_entry_position_key', ['tenantId', 'entryId', 'position'], {
  unique: true,
})
export class LedgerLineEntity extends AuditedEntity {
  @Column({ type: 'uuid', name: 'entry_id', nullable: false })
  entryId!: string;

  @Column({ type: 'integer', name: 'position', nullable: false })
  position!: number;

  @Column({
    type: 'varchar',
    length: 40,
    name: 'account_code',
    nullable: false,
  })
  accountCode!: string;

  @Column({ type: 'varchar', length: 6, name: 'side', nullable: false })
  side!: string;

  @Column({ type: 'bigint', name: 'amount_minor', nullable: false })
  amountMinor!: string;
}
