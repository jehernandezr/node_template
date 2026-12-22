import { TimestampColumn } from '@platform/persistence';
import { LongJobPlacement, LongJobStatus } from '@platform/scheduling';
import { Check, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { EnumSql } from './enum-sql.ts';

const OPEN = `"status" IN ('${LongJobStatus.Queued}', '${LongJobStatus.Running}')`;

/**
 * A long job of the service, in its catalog: written by `TypeOrmLongJobs.start` and claimed by the `LongJobRunner` of
 * a worker. Only one queued or running job holds a key; the finished ones are purged after the retention.
 */
@Entity({ name: 'long_jobs' })
@Check('long_jobs_status_check', `"status" IN (${EnumSql.of(LongJobStatus)})`)
@Check(
  'long_jobs_placement_check',
  `"placement" IN (${EnumSql.of(LongJobPlacement)})`,
)
@Index('long_jobs_queued_idx', ['createdAt'], {
  where: `"status" = '${LongJobStatus.Queued}'`,
})
@Index('long_jobs_running_idx', ['heartbeatAt'], {
  where: `"status" = '${LongJobStatus.Running}'`,
})
@Index('long_jobs_key_idx', ['key'], {
  unique: true,
  where: `${OPEN} AND "key" IS NOT NULL`,
})
@Index('long_jobs_finished_idx', ['finishedAt'], {
  where: `"finished_at" IS NOT NULL`,
})
export class LongJobEntity {
  @PrimaryColumn({
    type: 'text',
    name: 'job_id',
    primaryKeyConstraintName: 'PK_long_jobs',
  })
  jobId!: string;

  @Column({ type: 'text', nullable: false })
  kind!: string;

  @Column({ type: 'text', nullable: true })
  key!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  payload!: unknown;

  @Column({ type: 'text', nullable: false })
  status!: LongJobStatus;

  @Column({ type: 'text', nullable: false, default: LongJobPlacement.Worker })
  placement!: LongJobPlacement;

  @Column({ type: 'integer', name: 'progress_done', nullable: false })
  progressDone!: number;

  @Column({ type: 'integer', name: 'progress_total', nullable: true })
  progressTotal!: number | null;

  @Column({ type: 'jsonb', nullable: true })
  checkpoint!: unknown;

  @Column({ type: 'integer', nullable: false })
  attempts!: number;

  @Column({ type: 'boolean', name: 'cancel_requested', nullable: false })
  cancelRequested!: boolean;

  @Column({ type: 'text', name: 'last_error', nullable: true })
  lastError!: string | null;

  @TimestampColumn.required('created_at')
  createdAt!: Date;

  @TimestampColumn.optional('heartbeat_at')
  heartbeatAt!: Date | null;

  @TimestampColumn.optional('finished_at')
  finishedAt!: Date | null;
}
