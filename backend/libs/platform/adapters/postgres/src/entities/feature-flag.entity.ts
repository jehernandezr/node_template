import { TimestampColumn } from '@platform/persistence';
import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

/** The rule of a feature flag of the service, in its catalog: written by an operator through `TypeOrmFlagRules`. */
@Entity({ name: 'feature_flags' })
@Check(
  'feature_flags_rollout_percent_check',
  `"rollout_percent" BETWEEN 0 AND 100`,
)
export class FeatureFlagEntity {
  @PrimaryColumn({
    type: 'text',
    primaryKeyConstraintName: 'PK_feature_flags',
  })
  flag!: string;

  @Column({ type: 'boolean', nullable: false })
  enabled!: boolean;

  @Column({ type: 'integer', name: 'rollout_percent', nullable: false })
  rolloutPercent!: number;

  @Column({ type: 'text', array: true, nullable: true })
  users!: string[] | null;

  @Column({ type: 'text', array: true, nullable: true })
  tenants!: string[] | null;

  @Column({ type: 'text', array: true, nullable: true })
  plans!: string[] | null;

  @Column({ type: 'text', array: true, nullable: true })
  groups!: string[] | null;

  @Column({ type: 'text', nullable: true })
  variant!: string | null;

  @TimestampColumn.required('updated_at')
  updatedAt!: Date;
}
