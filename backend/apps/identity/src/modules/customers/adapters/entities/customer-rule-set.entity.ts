import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `customer_rule_sets`: named sets of catalog permissions of a business. */
@Entity({ name: 'customer_rule_sets' })
@Index('customer_rule_sets_tenant_name_key', ['tenantId', 'name'], {
  unique: true,
})
export class CustomerRuleSetEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 80, name: 'name', nullable: false })
  name!: string;

  @Column({ type: 'jsonb', name: 'permissions', nullable: false })
  permissions!: string[];
}
