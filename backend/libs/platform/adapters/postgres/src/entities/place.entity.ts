import { AuditedEntity } from '@platform/persistence';
import { Column, Entity, Index } from 'typeorm';

/** `places`: the countries, regions, cities and venues of the tenant, with their zone and, if known, their location. */
@Entity({ name: 'places' })
@Index('places_tenant_parent_name_idx', ['tenantId', 'parentId', 'name'])
export class PlaceEntity extends AuditedEntity {
  @Column({ type: 'varchar', length: 10, name: 'kind', nullable: false })
  kind!: string;

  @Column({ type: 'uuid', name: 'parent_id', nullable: true })
  parentId!: string | null;

  @Column({ type: 'varchar', length: 200, name: 'name', nullable: false })
  name!: string;

  @Column({ type: 'char', length: 2, name: 'country_code', nullable: false })
  countryCode!: string;

  @Column({ type: 'varchar', length: 64, name: 'time_zone', nullable: false })
  timeZone!: string;

  @Column({ type: 'double precision', name: 'latitude', nullable: true })
  latitude!: number | null;

  @Column({ type: 'double precision', name: 'longitude', nullable: true })
  longitude!: number | null;
}
