import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/** Key to logical shard, in the catalog of a `KeyedDatabaseSet`. */
@Entity({ name: 'shard_keys' })
export class ShardKeyEntity {
  @PrimaryColumn({
    type: 'text',
    name: 'key',
    primaryKeyConstraintName: 'shard_keys_pkey',
  })
  key!: string;

  @Column({ type: 'text', name: 'logical_shard', nullable: false })
  logicalShard!: string;

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  createdAt?: Date;
}
