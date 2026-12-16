import { TimestampColumn, VersionedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `sessions`, in the user's shard. */
@Entity({ name: 'sessions' })
@Index('sessions_user_active_idx', ['userId', 'lastRefreshAt'], {
  where: '"revoked_at" IS NULL',
})
export class SessionEntity extends VersionedEntity {
  @Column({ type: 'uuid', name: 'user_id', nullable: false })
  userId!: string;

  @Column({ type: 'uuid', name: 'home_tenant_id', nullable: false })
  homeTenantId!: string;

  @Column({ type: 'uuid', name: 'active_tenant_id', nullable: false })
  activeTenantId!: string;

  @Column({
    type: 'varchar',
    length: 16,
    name: 'audience',
    nullable: false,
    default: 'api',
  })
  audience!: string;

  @Column({ type: 'uuid', name: 'device_id', nullable: true })
  deviceId!: string | null;

  @Column({
    type: 'varchar',
    length: 120,
    name: 'device_name',
    nullable: false,
  })
  deviceName!: string;

  @Column({ type: 'varchar', length: 16, name: 'platform', nullable: false })
  platform!: string;

  @Column({ type: 'text', name: 'token_salt', nullable: false })
  tokenSalt!: string;

  @Column({ type: 'integer', name: 'generation', nullable: false })
  generation!: number;

  @TimestampColumn.optional('previous_generation_until')
  previousGenerationUntil!: Date | null;

  @Column({ type: 'jsonb', name: 'amr', nullable: false })
  amr!: string[];

  @TimestampColumn.required('auth_time')
  authTime!: Date;

  @TimestampColumn.optional('mfa_verified_at')
  mfaVerifiedAt!: Date | null;

  @TimestampColumn.required('idle_expires_at')
  idleExpiresAt!: Date;

  @TimestampColumn.required('absolute_expires_at')
  absoluteExpiresAt!: Date;

  @TimestampColumn.required('last_refresh_at')
  lastRefreshAt!: Date;

  @Column({ type: 'varchar', length: 64, name: 'ip', nullable: false })
  ip!: string;

  @Column({ type: 'varchar', length: 512, name: 'user_agent', nullable: true })
  userAgent!: string | null;

  @TimestampColumn.optional('revoked_at')
  revokedAt!: Date | null;

  @Column({
    type: 'varchar',
    length: 32,
    name: 'revocation_reason',
    nullable: true,
  })
  revocationReason!: string | null;
}
