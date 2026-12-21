import { TimestampColumn } from '@platform/persistence';
import { OneOffJobStatus } from '@platform/scheduling';
import { Check, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { EnumSql } from './enum-sql.ts';

const PENDING = `"status" = '${OneOffJobStatus.Pending}'`;

/**
 * A one-off job of the service, in its catalog: written by `TypeOrmOneOffJobs.scheduleOnce` and handed out by the
 * `OneOffJobDispatcher` once due. Only one pending job holds a key; the finished ones are purged after the retention.
 */
@Entity({ name: 'one_off_jobs' })
@Check(
  'one_off_jobs_status_check',
  `"status" IN (${EnumSql.of(OneOffJobStatus)})`,
)
@Index('one_off_jobs_due_idx', ['dueAt'], { where: PENDING })
@Index('one_off_jobs_key_idx', ['key'], {
  unique: true,
  where: `${PENDING} AND "key" IS NOT NULL`,
})
@Index('one_off_jobs_finished_idx', ['finishedAt'], {
  where: `"finished_at" IS NOT NULL`,
})
export class OneOffJobEntity {
  @PrimaryColumn({
    type: 'text',
    name: 'job_id',
    primaryKeyConstraintName: 'PK_one_off_jobs',
  })
  jobId!: string;

  @Column({ type: 'text', nullable: false })
  kind!: string;

  @Column({ type: 'text', nullable: true })
  key!: string | null;

  @Column({ type: 'jsonb', nullable: true })
  payload!: unknown;

  @TimestampColumn.required('due_at')
  dueAt!: Date;

  @Column({ type: 'integer', nullable: false })
  attempts!: number;

  @Column({ type: 'text', nullable: false })
  status!: OneOffJobStatus;

  @Column({ type: 'text', name: 'last_error', nullable: true })
  lastError!: string | null;

  @TimestampColumn.optional('finished_at')
  finishedAt!: Date | null;
}
