import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/** `saga_directory`, in the catalog: the tenant in whose shard each tracked saga lives and who requested it. */
@Entity({ name: 'saga_directory' })
export class SagaDirectoryEntity {
  @PrimaryColumn({
    type: 'uuid',
    name: 'saga_id',
    primaryKeyConstraintName: 'saga_directory_pkey',
  })
  sagaId!: string;

  @Column({ type: 'varchar', length: 64, name: 'type', nullable: false })
  type!: string;

  @Column({ type: 'uuid', name: 'tenant_id', nullable: false })
  tenantId!: string;

  @Column({ type: 'uuid', name: 'requested_by', nullable: false })
  requestedBy!: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt?: Date;
}
