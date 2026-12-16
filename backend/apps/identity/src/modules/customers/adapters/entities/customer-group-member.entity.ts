import { AuditedEntity, TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `customer_group_members`: the customers added to a group, each until its expiry if it has one. */
@Entity({ name: 'customer_group_members' })
@Index('customer_group_members_group_customer_key', ['groupId', 'customerId'], {
  unique: true,
})
@Index('customer_group_members_customer_idx', ['tenantId', 'customerId'])
export class CustomerGroupMemberEntity extends AuditedEntity {
  @Column({ type: 'uuid', name: 'group_id', nullable: false })
  groupId!: string;

  @Column({ type: 'uuid', name: 'customer_id', nullable: false })
  customerId!: string;

  @TimestampColumn.optional('expires_at')
  expiresAt!: Date | null;
}
