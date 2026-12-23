import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `invoices`: one invoice per closed period of a tenant, with its sequence number. */
@Entity({ name: 'invoices' })
@Index('invoices_tenant_number_key', ['tenantId', 'number'], { unique: true })
@Index('invoices_tenant_status_idx', ['tenantId', 'status', 'id'])
@Index('invoices_collection_idx', ['nextCollectionAt'])
@Index('invoices_unarchived_idx', ['issuedAt'], {
  where: '"archived_file_id" IS NULL',
})
export class InvoiceEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 32, name: 'number', nullable: false })
  number!: string;

  @Column({ type: 'date', name: 'period_start', nullable: false })
  periodStart!: string;

  @Column({ type: 'date', name: 'period_end', nullable: false })
  periodEnd!: string;

  @Column({ type: 'varchar', length: 16, name: 'status', nullable: false })
  status!: string;

  @Column({ type: 'varchar', length: 3, name: 'currency', nullable: false })
  currency!: string;

  @Column({ type: 'bigint', name: 'total_minor', nullable: false })
  totalMinor!: string;

  @Column({ type: 'timestamptz', name: 'issued_at', nullable: false })
  issuedAt!: Date;

  @Column({ type: 'timestamptz', name: 'paid_at', nullable: true })
  paidAt!: Date | null;

  @Column({ type: 'integer', name: 'failed_attempts', nullable: false })
  failedAttempts!: number;

  @Column({ type: 'timestamptz', name: 'next_collection_at', nullable: true })
  nextCollectionAt!: Date | null;

  @Column({ type: 'uuid', name: 'archived_file_id', nullable: true })
  archivedFileId!: string | null;
}
