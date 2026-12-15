import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** `tenant_moves`, in the catalog: a tenant move, its saga and what stage it is in. */
@Entity({ name: 'tenant_moves' })
@Index('tenant_moves_one_running_key', ['tenantId'], {
  unique: true,
  where: `"status" = 'running'`,
})
@Index('tenant_moves_switched_idx', ['status', 'switchedAt'])
export class TenantMoveEntity {
  @PrimaryColumn({ type: 'uuid', name: 'move_id' })
  moveId!: string;

  @Column({ type: 'uuid', name: 'tenant_id', nullable: false })
  tenantId!: string;

  @Column({
    type: 'varchar',
    length: 64,
    name: 'target_group',
    nullable: false,
  })
  targetGroup!: string;

  @Column({
    type: 'varchar',
    length: 64,
    name: 'target_region',
    nullable: false,
  })
  targetRegion!: string;

  @Column({ type: 'uuid', name: 'saga_id', nullable: false })
  sagaId!: string;

  @Column({ type: 'varchar', length: 16, name: 'status', nullable: false })
  status!: string;

  @TimestampColumn.required('started_at')
  startedAt!: Date;

  @Column({ type: 'uuid', name: 'requested_by', nullable: true })
  requestedBy!: string | null;

  @Column({ type: 'varchar', length: 200, name: 'reason', nullable: true })
  reason!: string | null;

  @TimestampColumn.optional('switched_at')
  switchedAt!: Date | null;

  @TimestampColumn.optional('cleanup_attempted_at')
  cleanupAttemptedAt!: Date | null;
}
