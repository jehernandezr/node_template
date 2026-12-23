import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `files`, in the tenant's shard. `created_by` is the uploader and this column, their home tenant. */
@Entity({ name: 'files' })
@Index('files_delete_after_idx', ['deleteAfter'])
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

  @Column({
    type: 'varchar',
    length: 1024,
    name: 'multipart_upload_id',
    nullable: true,
  })
  multipartUploadId!: string | null;

  @Column({ type: 'varchar', length: 16, name: 'rejection', nullable: true })
  rejection!: string | null;

  @Column({ type: 'timestamptz', name: 'delete_after', nullable: true })
  deleteAfter!: Date | null;

  @Column({ type: 'timestamptz', name: 'locked_until', nullable: true })
  lockedUntil!: Date | null;

  @Column({
    type: 'varchar',
    length: 32,
    name: 'record_class',
    nullable: true,
  })
  recordClass!: string | null;
}
