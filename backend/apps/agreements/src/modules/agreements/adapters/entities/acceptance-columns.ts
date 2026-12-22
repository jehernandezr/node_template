import { TimestampColumn } from '@platform/persistence';
import { Column, PrimaryColumn } from 'typeorm';

/** The columns both acceptance tables share. */
export abstract class AcceptanceColumns {
  @PrimaryColumn({ type: 'uuid', name: 'id' })
  id!: string;

  /** The tenant bound, or the home tenant of the person; each table maps it to its own column. */
  abstract tenantId: string;

  @Column({ type: 'uuid', name: 'user_id', nullable: false })
  userId!: string;

  @Column({ type: 'uuid', name: 'agreement_id', nullable: false })
  agreementId!: string;

  @Column({ type: 'uuid', name: 'version_id', nullable: false })
  versionId!: string;

  @Column({ type: 'integer', name: 'version', nullable: false })
  version!: number;

  @Column({ type: 'varchar', length: 44, name: 'sha256', nullable: false })
  sha256!: string;

  @Column({ type: 'varchar', length: 32, name: 'method', nullable: false })
  method!: string;

  @TimestampColumn.required('accepted_at')
  acceptedAt!: Date;

  @TimestampColumn.optional('revoked_at')
  revokedAt!: Date | null;

  @Column({ type: 'varchar', length: 45, name: 'ip', nullable: false })
  ip!: string;

  @Column({ type: 'varchar', length: 512, name: 'user_agent', nullable: false })
  userAgent!: string;

  @Column({ type: 'varchar', length: 128, name: 'device_id', nullable: true })
  deviceId!: string | null;

  @Column({ type: 'varchar', length: 64, name: 'trace_id', nullable: true })
  traceId!: string | null;

  @Column({ type: 'varchar', length: 256, name: 'signature', nullable: true })
  signature!: string | null;

  @Column({ type: 'uuid', name: 'evidence_file_id', nullable: true })
  evidenceFileId!: string | null;
}
