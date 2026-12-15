import { TimestampColumn } from '../transformers/timestamp-column.ts';
import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Write fence of a tenant that was moved or is being moved out of this shard. Written and
 * read by `TenantWriteFence` from `@platform/persistence`; one row is enough to reject every write of the tenant here.
 */
@Entity({ name: 'tenant_write_fences' })
export class TenantWriteFenceEntity {
  @PrimaryColumn({ type: 'text', name: 'tenant_id' })
  tenantId!: string;

  @Column({ type: 'text', name: 'move_id', nullable: false })
  moveId!: string;

  @TimestampColumn.required('created_at')
  createdAt!: Date;

  /** When the move pivoted; while it is null the move is halfway and holds back maintenance. */
  @TimestampColumn.optional('switched_at')
  switchedAt!: Date | null;
}
