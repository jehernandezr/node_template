import { AuditedEntity } from '@platform/persistence';
import { Column, Entity } from 'typeorm';

/** `tenants`, in the tenant's shard. `tenant_id` is its own id. */
@Entity({ name: 'tenants' })
export class TenantEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 63, name: 'slug', nullable: false })
  slug!: string;

  @Column({ type: 'varchar', length: 120, name: 'name', nullable: false })
  name!: string;

  @Column({ type: 'varchar', length: 32, name: 'region', nullable: false })
  region!: string;

  @Column({ type: 'varchar', length: 32, name: 'kind', nullable: false })
  kind!: string;

  @Column({ type: 'varchar', length: 32, name: 'status', nullable: false })
  status!: string;

  @Column({
    type: 'varchar',
    length: 200,
    name: 'status_reason',
    nullable: true,
  })
  statusReason!: string | null;

  @Column({
    type: 'varchar',
    length: 16,
    name: 'customer_sign_up',
    nullable: false,
    default: 'closed',
  })
  customerSignUp!: string;

  @Column({
    type: 'varchar',
    length: 16,
    name: 'customer_guests',
    nullable: false,
    default: 'closed',
  })
  customerGuests!: string;

  @Column({
    type: 'integer',
    name: 'customer_guest_retention_days',
    nullable: true,
  })
  customerGuestRetentionDays!: number | null;

  @Column({
    type: 'varchar',
    length: 16,
    name: 'pinned_api_version',
    nullable: true,
  })
  pinnedApiVersion!: string | null;

  @Column({ type: 'text', array: true, name: 'plan_features', nullable: true })
  planFeatures!: string[] | null;

  @Column({ type: 'timestamptz', name: 'plan_changed_at', nullable: true })
  planChangedAt!: Date | null;
}
