import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `customer_social_identities`: a provider account that signs in to a customer account, in the shard of the business. */
@Entity({ name: 'customer_social_identities' })
@Index(
  'customer_social_identities_tenant_subject_key',
  ['tenantId', 'provider', 'subject'],
  { unique: true },
)
@Index(
  'customer_social_identities_tenant_customer_key',
  ['tenantId', 'customerId', 'provider'],
  { unique: true },
)
export class CustomerSocialIdentityEntity extends AuditedEntity {
  @Column({ type: 'uuid', name: 'customer_id', nullable: false })
  customerId!: string;

  @Column({ type: 'varchar', length: 16, name: 'provider', nullable: false })
  provider!: string;

  @Column({ type: 'varchar', length: 255, name: 'subject', nullable: false })
  subject!: string;

  @Column({ type: 'varchar', length: 254, name: 'email', nullable: true })
  email!: string | null;
}
