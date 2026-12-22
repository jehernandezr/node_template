import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/** `webhook_deliveries`, in the tenant's shard, isolated per tenant; one row per message and endpoint. */
@Entity({ name: 'webhook_deliveries' })
export class WebhookDeliveryEntity {
  @PrimaryColumn({ type: 'uuid', name: 'id' })
  id!: string;

  @Column({ type: 'uuid', name: 'tenant_id', nullable: false })
  tenantId!: string;

  @Column({ type: 'uuid', name: 'endpoint_id', nullable: false })
  endpointId!: string;

  @Column({ type: 'varchar', length: 128, name: 'message_id', nullable: false })
  messageId!: string;

  @Column({ type: 'varchar', length: 64, name: 'event_type', nullable: false })
  eventType!: string;

  @Column({ type: 'text', name: 'body', nullable: false })
  body!: string;

  @Column({ type: 'varchar', length: 16, name: 'status', nullable: false })
  status!: string;

  @Column({ type: 'integer', name: 'attempts', nullable: false })
  attempts!: number;

  @TimestampColumn.required('created_at')
  createdAt!: Date;

  @TimestampColumn.optional('next_attempt_at')
  nextAttemptAt!: Date | null;

  @TimestampColumn.optional('last_attempt_at')
  lastAttemptAt!: Date | null;

  @Column({ type: 'integer', name: 'last_response_status', nullable: true })
  lastResponseStatus!: number | null;

  @Column({ type: 'varchar', length: 256, name: 'last_error', nullable: true })
  lastError!: string | null;
}
