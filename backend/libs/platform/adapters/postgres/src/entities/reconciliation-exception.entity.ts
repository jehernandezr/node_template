import { TimestampColumn } from '@platform/persistence';
import { ExceptionStatus, MovementSide } from '@platform/reconciliation';
import { Check, Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { EnumSql } from './enum-sql.ts';

/**
 * A movement a reconciliation run left unmatched, in the service catalog: written by
 * `TypeOrmReconciliationExceptions.record` and worked from the backoffice. A run holds one exception per movement.
 */
@Entity({ name: 'reconciliation_exceptions' })
@Check(
  'reconciliation_exceptions_side_check',
  `"side" IN (${EnumSql.of(MovementSide)})`,
)
@Check(
  'reconciliation_exceptions_status_check',
  `"status" IN (${EnumSql.of(ExceptionStatus)})`,
)
@Index(
  'reconciliation_exceptions_movement_idx',
  ['run', 'side', 'movementId'],
  { unique: true },
)
@Index('reconciliation_exceptions_open_idx', ['createdAt'], {
  where: `"status" = '${ExceptionStatus.Open}'`,
})
export class ReconciliationExceptionEntity {
  @PrimaryColumn({
    type: 'text',
    name: 'exception_id',
    primaryKeyConstraintName: 'PK_reconciliation_exceptions',
  })
  exceptionId!: string;

  @Column({ type: 'text', nullable: false })
  run!: string;

  @Column({ type: 'text', nullable: false })
  side!: MovementSide;

  @Column({ type: 'text', name: 'movement_id', nullable: false })
  movementId!: string;

  @Column({ type: 'text', nullable: false })
  amount!: string;

  @Column({ type: 'text', nullable: false })
  currency!: string;

  @TimestampColumn.required('movement_date')
  movementDate!: Date;

  @Column({ type: 'text', nullable: true })
  reference!: string | null;

  @Column({ type: 'text', nullable: true })
  counterparty!: string | null;

  @Column({ type: 'text', nullable: false })
  status!: ExceptionStatus;

  @Column({ type: 'text', name: 'owner_id', nullable: true })
  ownerId!: string | null;

  @Column({ type: 'text', nullable: true })
  resolution!: string | null;

  @Column({ type: 'text', name: 'resolved_by', nullable: true })
  resolvedBy!: string | null;

  @TimestampColumn.required('created_at')
  createdAt!: Date;

  @TimestampColumn.optional('resolved_at')
  resolvedAt!: Date | null;
}
