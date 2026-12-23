import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `unit_claims`: units taken for good, one row per unit, unique per tenant and resource. */
@Entity({ name: 'unit_claims' })
@Index(
  'unit_claims_tenant_resource_unit_key',
  ['tenantId', 'resource', 'unit'],
  {
    unique: true,
  },
)
export class UnitClaimEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 200, name: 'resource', nullable: false })
  resource!: string;

  @Column({ type: 'varchar', length: 100, name: 'unit', nullable: false })
  unit!: string;

  @Column({ type: 'varchar', length: 200, name: 'owner_ref', nullable: false })
  ownerRef!: string;
}
