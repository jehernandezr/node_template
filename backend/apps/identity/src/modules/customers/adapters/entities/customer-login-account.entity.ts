import { TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** `customer_login_accounts`, in identity's catalog: the login each joined customer account belongs to. */
@Entity({ name: 'customer_login_accounts' })
@Index('customer_login_accounts_login_idx', ['loginId'])
export class CustomerLoginAccountEntity {
  @PrimaryColumn({ type: 'uuid', name: 'customer_id' })
  customerId!: string;

  @Column({ type: 'uuid', name: 'login_id', nullable: false })
  loginId!: string;

  @Column({ type: 'uuid', name: 'tenant_id', nullable: false })
  tenantId!: string;

  @TimestampColumn.required('linked_at')
  linkedAt!: Date;
}
