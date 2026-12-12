import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/**
 * `saga_directory`, in the catalog of the saga log: the shard that holds each saga, the tenant it acts for, who
 * requested it and its idempotency key, unique per tenant across every shard.
 */
@Entity({ name: 'saga_directory' })
export class SagaDirectoryEntity {
  @PrimaryColumn({
    type: 'uuid',
    name: 'saga_id',
    primaryKeyConstraintName: 'saga_directory_pkey',
  })
  sagaId!: string;

  @Column({ type: 'varchar', length: 120, name: 'type', nullable: false })
  type!: string;

  @Column({ type: 'uuid', name: 'tenant_id', nullable: false })
  tenantId!: string;

  @Column({
    type: 'varchar',
    length: 200,
    name: 'requested_by',
    nullable: true,
  })
  requestedBy!: string | null;

  @Column({
    type: 'varchar',
    length: 200,
    name: 'idempotency_key',
    nullable: true,
  })
  idempotencyKey!: string | null;

  @Column({ type: 'text', name: 'logical_shard', nullable: false })
  logicalShard!: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt?: Date;
}
