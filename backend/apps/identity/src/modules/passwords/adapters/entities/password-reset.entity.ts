import { TimestampColumn, VersionedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `password_resets`, in the user's shard. */
@Entity({ name: 'password_resets' })
@Index('password_resets_user_idx', ['userId'])
export class PasswordResetEntity extends VersionedEntity {
  @Column({ type: 'uuid', name: 'user_id', nullable: false })
  userId!: string;

  @Column({ type: 'text', name: 'token_hash', nullable: false })
  tokenHash!: string;

  @TimestampColumn.required('expires_at')
  expiresAt!: Date;

  @TimestampColumn.optional('used_at')
  usedAt!: Date | null;
}
