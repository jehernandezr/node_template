import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** Logical shard to physical instance, in the global catalog. */
@Entity({ name: 'shard_instances' })
export class ShardInstanceEntity {
  @PrimaryColumn({ type: 'text', name: 'logical_shard' })
  logicalShard!: string;

  @Column({ type: 'text', name: 'instance', nullable: false })
  instance!: string;

  @TimestampColumn.required('updated_at')
  updatedAt!: Date;
}
