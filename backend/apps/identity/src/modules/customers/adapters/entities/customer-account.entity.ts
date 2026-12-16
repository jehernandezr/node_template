import { AuditedEntity, TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `customer_accounts`, in the shard of the business. */
@Entity({ name: 'customer_accounts' })
@Index('customer_accounts_tenant_email_key', ['tenantId', 'email'], {
  unique: true,
})
export class CustomerAccountEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 254, name: 'email', nullable: false })
  email!: string;

  @Column({
    type: 'varchar',
    length: 120,
    name: 'display_name',
    nullable: false,
  })
  displayName!: string;

  @Column({ type: 'varchar', length: 35, name: 'locale', nullable: false })
  locale!: string;

  @Column({ type: 'varchar', length: 32, name: 'status', nullable: false })
  status!: string;

  @Column({ type: 'text', name: 'password_hash', nullable: false })
  passwordHash!: string;

  @TimestampColumn.optional('email_verified_at')
  emailVerifiedAt!: Date | null;
}
