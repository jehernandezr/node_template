import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** `webhook_endpoints`, in the tenant's shard, isolated per tenant; the secrets are sealed with the endpoint id. */
@Entity({ name: 'webhook_endpoints' })
export class WebhookEndpointEntity {
  @PrimaryColumn({ type: 'uuid', name: 'id' })
  id!: string;

  @Column({ type: 'uuid', name: 'tenant_id', nullable: false })
  tenantId!: string;

  @Column({ type: 'varchar', length: 2048, name: 'url', nullable: false })
  url!: string;

  @Column({ type: 'text', array: true, name: 'event_types', nullable: false })
  eventTypes!: string[];

  @Column({ type: 'varchar', length: 256, name: 'description', nullable: true })
  description!: string | null;

  @Column({ type: 'varchar', length: 16, name: 'status', nullable: false })
  status!: string;

  @Column({
    type: 'varchar',
    length: 256,
    name: 'secret_sealed',
    nullable: false,
  })
  secretSealed!: string;

  @Column({
    type: 'varchar',
    length: 256,
    name: 'previous_secret_sealed',
    nullable: true,
  })
  previousSecretSealed!: string | null;

  @TimestampColumn.optional('previous_secret_until')
  previousSecretUntil!: Date | null;

  @TimestampColumn.required('created_at')
  createdAt!: Date;

  @TimestampColumn.required('secret_rotated_at')
  secretRotatedAt!: Date;

  @TimestampColumn.optional('failing_since')
  failingSince!: Date | null;
}
