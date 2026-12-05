import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/**
 * `invoice_lines`: the lines of an invoice, in the order they were issued. `description` is the text the release before
 * the line parameters reads; it goes away in a later contract step.
 */
@Entity({ name: 'invoice_lines' })
@Index('invoice_lines_invoice_idx', ['tenantId', 'invoiceId', 'position'])
export class InvoiceLineEntity extends AuditedEntity {
  @Column({ type: 'uuid', name: 'invoice_id', nullable: false })
  invoiceId!: string;

  @Column({ type: 'integer', name: 'position', nullable: false })
  position!: number;

  @Column({ type: 'varchar', length: 16, name: 'kind', nullable: false })
  kind!: string;

  @Column({
    type: 'varchar',
    length: 200,
    name: 'description',
    nullable: false,
  })
  description!: string;

  @Column({ type: 'varchar', length: 120, name: 'plan_name', nullable: true })
  planName!: string | null;

  @Column({ type: 'varchar', length: 16, name: 'metric', nullable: true })
  metric!: string | null;

  @Column({ type: 'bigint', name: 'quantity', nullable: true })
  quantity!: string | null;

  @Column({ type: 'bigint', name: 'amount_minor', nullable: false })
  amountMinor!: string;
}
