import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** `agreement_versions`, in the catalog: the immutable versions of each agreement. */
@Entity({ name: 'agreement_versions' })
export class AgreementVersionEntity {
  @PrimaryColumn({ type: 'uuid', name: 'id' })
  id!: string;

  @Column({ type: 'uuid', name: 'agreement_id', nullable: false })
  agreementId!: string;

  @Column({ type: 'integer', name: 'version', nullable: false })
  version!: number;

  @Column({ type: 'uuid', name: 'file_id', nullable: false })
  fileId!: string;

  @Column({ type: 'varchar', length: 44, name: 'sha256', nullable: false })
  sha256!: string;

  @Column({ type: 'varchar', length: 35, name: 'language', nullable: false })
  language!: string;

  @TimestampColumn.required('effective_at')
  effectiveAt!: Date;

  @Column({ type: 'varchar', length: 8, name: 'change', nullable: false })
  change!: string;

  @Column({ type: 'integer', name: 'grace_days', nullable: false })
  graceDays!: number;

  @Column({ type: 'jsonb', name: 'audiences', nullable: false })
  audiences!: { kind: string; value?: string }[];

  @TimestampColumn.required('published_at')
  publishedAt!: Date;
}
