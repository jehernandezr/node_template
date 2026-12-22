import { AuditedEntity } from '@platform/persistence';
import { Column, Entity } from 'typeorm';

/** `files`, in the tenant's shard. `created_by` is the uploader and this column, their home tenant. */
@Entity({ name: 'files' })
export class FileRecordEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 255, name: 'file_name', nullable: false })
  fileName!: string;

  @Column({
    type: 'varchar',
    length: 255,
    name: 'content_type',
    nullable: false,
  })
  contentType!: string;

  @Column({ type: 'bigint', name: 'size', nullable: false })
  size!: string;

  @Column({ type: 'varchar', length: 16, name: 'status', nullable: false })
  status!: string;

  @Column({ type: 'uuid', name: 'created_by_home_tenant_id', nullable: false })
  createdByHomeTenantId!: string;

  @Column({ type: 'timestamptz', name: 'ready_at', nullable: true })
  readyAt!: Date | null;

  @Column({ type: 'varchar', length: 44, name: 'sha256', nullable: true })
  sha256!: string | null;
}
