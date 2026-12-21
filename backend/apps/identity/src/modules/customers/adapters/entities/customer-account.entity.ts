import { AuditedEntity, TimestampColumn } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `customer_accounts`, in the shard of the business. */
@Entity({ name: 'customer_accounts' })
@Index('customer_accounts_tenant_registered_email_key', ['tenantId', 'email'], {
  unique: true,
  where: `"status" IN ('pending_verification', 'active')`,
})
@Index('customer_accounts_tenant_registered_phone_key', ['tenantId', 'phone'], {
  unique: true,
  where: `"phone" IS NOT NULL AND "status" IN ('pending_verification', 'active')`,
})
@Index('customer_accounts_tenant_guest_email_idx', ['tenantId', 'email'], {
  where: `"status" = 'guest'`,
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

  @Column({ type: 'text', name: 'password_hash', nullable: true })
  passwordHash!: string | null;

  @TimestampColumn.optional('email_verified_at')
  emailVerifiedAt!: Date | null;

  @Column({ type: 'varchar', length: 16, name: 'phone', nullable: true })
  phone!: string | null;

  @TimestampColumn.optional('phone_verified_at')
  phoneVerifiedAt!: Date | null;

  @Column({ type: 'uuid', name: 'claimed_by', nullable: true })
  claimedBy!: string | null;

  @TimestampColumn.optional('claimed_at')
  claimedAt!: Date | null;

  @TimestampColumn.optional('erased_at')
  erasedAt!: Date | null;
}
