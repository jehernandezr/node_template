import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';
import { BigintNumberTransformer } from './bigint-number.transformer.ts';

/** `approval_requests`: the maker-checker requests of the tenant; the approvals gathered are a JSON list. */
@Entity({ name: 'approval_requests' })
@Index(
  'approval_requests_tenant_pending_expiry_idx',
  ['tenantId', 'expiresAt'],
  {
    where: `"status" = 'pending'`,
  },
)
export class ApprovalRequestEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 100, name: 'action', nullable: false })
  action!: string;

  @Column({ type: 'varchar', length: 200, name: 'subject', nullable: false })
  subject!: string;

  @Column({
    type: 'bigint',
    name: 'amount_minor',
    nullable: true,
    transformer: new BigintNumberTransformer(),
  })
  amountMinor!: number | null;

  @Column({ type: 'jsonb', name: 'payload', nullable: false })
  payload!: Record<string, unknown>;

  @Column({ type: 'varchar', length: 64, name: 'maker_id', nullable: false })
  makerId!: string;

  @Column({ type: 'integer', name: 'required_approvals', nullable: false })
  requiredApprovals!: number;

  @Column({ type: 'varchar', length: 100, name: 'permission', nullable: false })
  permission!: string;

  @Column({ type: 'jsonb', name: 'approvals', nullable: false })
  approvals!: { approverId: string; at: string }[];

  @Column({ type: 'varchar', length: 10, name: 'status', nullable: false })
  status!: string;

  @Column({ type: 'varchar', length: 500, name: 'reason', nullable: true })
  reason!: string | null;

  @Column({ type: 'timestamptz', name: 'requested_at', nullable: false })
  requestedAt!: Date;

  @Column({ type: 'timestamptz', name: 'expires_at', nullable: false })
  expiresAt!: Date;

  @Column({ type: 'timestamptz', name: 'decided_at', nullable: true })
  decidedAt!: Date | null;
}
