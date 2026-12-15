import { TimestampColumn, VersionedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `devices`, in the user's shard. */
@Entity({ name: 'devices' })
@Index('devices_user_idx', ['userId', 'lastSeenAt'])
export class DeviceEntity extends VersionedEntity {
  @Column({ type: 'uuid', name: 'user_id', nullable: false })
  userId!: string;

  @Column({ type: 'varchar', length: 120, name: 'name', nullable: false })
  name!: string;

  @Column({ type: 'varchar', length: 16, name: 'platform', nullable: false })
  platform!: string;

  @Column({ type: 'text', name: 'public_key', nullable: false })
  publicKey!: string;

  @TimestampColumn.required('first_seen_at')
  firstSeenAt!: Date;

  @TimestampColumn.required('last_seen_at')
  lastSeenAt!: Date;

  @Column({ type: 'varchar', length: 64, name: 'last_ip', nullable: false })
  lastIp!: string;

  @TimestampColumn.optional('trusted_until')
  trustedUntil!: Date | null;

  @Column({ type: 'boolean', name: 'verifier', nullable: false })
  verifier!: boolean;

  @Column({ type: 'varchar', length: 512, name: 'push_token', nullable: true })
  pushToken!: string | null;

  @TimestampColumn.optional('removed_at')
  removedAt!: Date | null;
}
