import { Column, Entity } from 'typeorm';
import { AcceptanceColumns } from './acceptance-columns.ts';

/** `user_acceptances`, in the shard of the person. */
@Entity({ name: 'user_acceptances' })
export class UserAcceptanceEntity extends AcceptanceColumns {
  /** The home tenant of the person. */
  @Column({ type: 'uuid', name: 'home_tenant_id', nullable: false })
  tenantId!: string;
}
