import { TimestampColumn, VersionedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `mfa_recoveries`: the user's second factor recoveries. */
@Entity({ name: 'mfa_recoveries' })
@Index('mfa_recoveries_user_idx', ['userId', 'requestedAt'])
export class MfaRecoveryEntity extends VersionedEntity {
  @Column({ type: 'uuid', name: 'user_id', nullable: false })
  userId!: string;

  @Column({ type: 'text', name: 'token_hash', nullable: false })
  tokenHash!: string;

  @TimestampColumn.required('requested_at')
  requestedAt!: Date;

  @TimestampColumn.required('available_at')
  availableAt!: Date;

  @Column({ type: 'varchar', length: 16, name: 'status', nullable: false })
  status!: string;
}
