import { AuditedEntity, TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `api_keys`, in the tenant shard. */
@Entity({ name: 'api_keys' })
@Index('api_keys_service_account_idx', ['tenantId', 'serviceAccountId'])
export class ApiKeyEntity extends AuditedEntity {
  @Column({ type: 'uuid', name: 'service_account_id', nullable: false })
  serviceAccountId!: string;

  @Index('api_keys_prefix_key', { unique: true })
  @Column({ type: 'varchar', length: 16, name: 'prefix', nullable: false })
  prefix!: string;

  @Column({ type: 'text', name: 'secret_hmac', nullable: false })
  secretHmac!: string;

  @Column({ type: 'varchar', length: 8, name: 'environment', nullable: false })
  environment!: string;

  @TimestampColumn.optional('expires_at')
  expiresAt!: Date | null;

  @Column({ type: 'jsonb', name: 'allowed_cidrs', nullable: false })
  allowedCidrs!: string[];

  @TimestampColumn.optional('last_used_at')
  lastUsedAt!: Date | null;

  @Column({ type: 'varchar', length: 16, name: 'status', nullable: false })
  status!: string;

  @TimestampColumn.optional('valid_until')
  validUntil!: Date | null;
}
