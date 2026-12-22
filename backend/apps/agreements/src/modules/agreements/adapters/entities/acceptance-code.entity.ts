import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** `acceptance_codes`, in the shard of the person: the hash of each emailed code and its tries. */
@Entity({ name: 'acceptance_codes' })
export class AcceptanceCodeEntity {
  @PrimaryColumn({ type: 'uuid', name: 'id' })
  id!: string;

  @Column({ type: 'uuid', name: 'home_tenant_id', nullable: false })
  homeTenantId!: string;

  @Column({ type: 'uuid', name: 'user_id', nullable: false })
  userId!: string;

  @Column({ type: 'uuid', name: 'version_id', nullable: false })
  versionId!: string;

  @Column({ type: 'char', length: 64, name: 'code_hash', nullable: false })
  codeHash!: string;

  @TimestampColumn.required('expires_at')
  expiresAt!: Date;

  @Column({ type: 'integer', name: 'attempts', nullable: false })
  attempts!: number;

  @TimestampColumn.optional('used_at')
  usedAt!: Date | null;
}
