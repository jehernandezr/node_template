import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `customer_permissions`: the catalog of permissions a business defines for its customers. */
@Entity({ name: 'customer_permissions' })
@Index('customer_permissions_tenant_key_key', ['tenantId', 'key'], {
  unique: true,
})
export class CustomerPermissionEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 64, name: 'key', nullable: false })
  key!: string;

  @Column({
    type: 'varchar',
    length: 200,
    name: 'description',
    nullable: false,
  })
  description!: string;
}
