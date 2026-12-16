import { AuditedEntity, TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/**
 * `customer_grants`: a rule set or a single permission given to a group or a customer. Exactly one of `group_id` and
 * `customer_id` is set, and exactly one of `rule_set_id` and `permission`.
 */
@Entity({ name: 'customer_grants' })
@Index('customer_grants_group_idx', ['tenantId', 'groupId'])
@Index('customer_grants_customer_idx', ['tenantId', 'customerId'])
@Index('customer_grants_rule_set_idx', ['ruleSetId'])
export class CustomerGrantEntity extends AuditedEntity {
  @Column({ type: 'uuid', name: 'group_id', nullable: true })
  groupId!: string | null;

  @Column({ type: 'uuid', name: 'customer_id', nullable: true })
  customerId!: string | null;

  @Column({ type: 'uuid', name: 'rule_set_id', nullable: true })
  ruleSetId!: string | null;

  @Column({ type: 'varchar', length: 64, name: 'permission', nullable: true })
  permission!: string | null;

  @TimestampColumn.optional('expires_at')
  expiresAt!: Date | null;
}
