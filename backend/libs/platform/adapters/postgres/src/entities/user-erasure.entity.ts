import { TimestampTransformer } from '@platform/persistence';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A user whose data the service hides until its purge: one row per user in every shard of the service, written by
 * `UserErasures`. A restore deletes it; the service's purge job erases the data for good and then deletes it.
 */
@Entity({ name: 'user_erasures' })
@Index('user_erasures_erased_at_idx', ['erasedAt'])
export class UserErasureEntity {
  @PrimaryColumn({
    type: 'uuid',
    name: 'user_id',
    primaryKeyConstraintName: 'PK_user_erasures',
  })
  userId!: string;

  @Column({ type: 'uuid', name: 'home_tenant_id', nullable: false })
  homeTenantId!: string;

  @Column({
    type: 'timestamptz',
    name: 'erased_at',
    nullable: false,
    transformer: new TimestampTransformer(),
  })
  erasedAt!: Date;
}
