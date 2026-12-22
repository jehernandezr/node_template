import { Column, Entity } from 'typeorm';
import { AcceptanceColumns } from './acceptance-columns.ts';

/** `tenant_acceptances`, in the tenant's shard, isolated per tenant; `user_id` is the member who signed. */
@Entity({ name: 'tenant_acceptances' })
export class TenantAcceptanceEntity extends AcceptanceColumns {
  /** The tenant bound. */
  @Column({ type: 'uuid', name: 'tenant_id', nullable: false })
  tenantId!: string;
}
