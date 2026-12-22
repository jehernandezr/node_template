import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/**
 * A finished run of a scheduled job of the service, in its catalog: written by `TypeOrmJobRunLog` when the run ends
 * and deleted after `JobRunLog.RETENTION_DAYS`.
 */
@Entity({ name: 'job_runs' })
@Index('job_runs_job_started_at_idx', ['job', 'startedAt'])
@Index('job_runs_started_at_idx', ['startedAt'])
export class JobRunEntity {
  @PrimaryColumn({
    type: 'text',
    name: 'run_id',
    primaryKeyConstraintName: 'PK_job_runs',
  })
  runId!: string;

  @Column({ type: 'text', nullable: false })
  job!: string;

  @Column({ type: 'text', nullable: false })
  trigger!: string;

  @Column({ type: 'text', nullable: false })
  result!: string;

  @TimestampColumn.required('started_at')
  startedAt!: Date;

  @TimestampColumn.required('finished_at')
  finishedAt!: Date;

  @Column({ type: 'integer', name: 'failed_items', nullable: false })
  failedItems!: number;

  @Column({ type: 'text', nullable: true })
  error!: string | null;
}
