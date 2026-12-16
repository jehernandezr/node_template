import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `customer_groups`: the customer groups of a business. */
@Entity({ name: 'customer_groups' })
@Index('customer_groups_tenant_name_key', ['tenantId', 'name'], {
  unique: true,
})
export class CustomerGroupEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 80, name: 'name', nullable: false })
  name!: string;

  @Column({ type: 'boolean', name: 'every_customer', nullable: false })
  everyCustomer!: boolean;
}
