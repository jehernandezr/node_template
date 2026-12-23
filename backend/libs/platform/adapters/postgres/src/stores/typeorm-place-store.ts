import {
  PlaceKind,
  type NearbyPlace,
  type NearbyQuery,
  type Place,
  type PlaceStore,
} from '@platform/places';
import {
  TenantIsolatedRepository,
  type RepositoryKit,
} from '@platform/persistence';
import { PlaceEntity } from '../entities/place.entity.ts';

const DISTANCE =
  'earth_distance(ll_to_earth(:latitude, :longitude), ll_to_earth(place.latitude, place.longitude))';

/**
 * `PlaceStore` over `places` of the tenant's shard. "Near me" uses `earthdistance`: `earth_box` narrows the rows with
 * the GiST index on `ll_to_earth`, and `earth_distance` keeps those inside the radius and orders them.
 */
export class TypeOrmPlaceStore
  extends TenantIsolatedRepository
  implements PlaceStore
{
  /**
   * @param kit Repository kit of the feature that registers the place entities.
   */
  constructor(kit: RepositoryKit) {
    super(kit);
  }

  async save(place: Place): Promise<void> {
    const tenantId = this.tenantId();
    const existing = await this.readPrimary((manager) =>
      manager.findOneBy(PlaceEntity, { id: place.id, tenantId }),
    );
    if (existing === null) {
      await this.insertOwned(PlaceEntity, TypeOrmPlaceStore.rowOf(place));
      return;
    }
    Object.assign(existing, TypeOrmPlaceStore.fieldsOf(place));
    await this.updateOwned(PlaceEntity, existing);
  }

  async find(placeId: string): Promise<Place | null> {
    const tenantId = this.tenantId();
    const row = await this.readPrimary((manager) =>
      manager.findOneBy(PlaceEntity, { id: placeId, tenantId }),
    );
    return row === null ? null : TypeOrmPlaceStore.placeOf(row);
  }

  async children(parentId: string): Promise<readonly Place[]> {
    const tenantId = this.tenantId();
    const rows = await this.read((manager) =>
      manager.find(PlaceEntity, {
        where: { tenantId, parentId },
        order: { name: 'ASC', id: 'ASC' },
      }),
    );
    return rows.map((row) => TypeOrmPlaceStore.placeOf(row));
  }

  async near(query: NearbyQuery): Promise<readonly NearbyPlace[]> {
    const tenantId = this.tenantId();
    const { entities, raw } = await this.read((manager) => {
      const builder = manager
        .createQueryBuilder(PlaceEntity, 'place')
        .addSelect(DISTANCE, 'distance')
        .where('place.tenantId = :tenantId', { tenantId })
        .andWhere('place.latitude IS NOT NULL')
        .andWhere(
          'earth_box(ll_to_earth(:latitude, :longitude), :radius) @> ll_to_earth(place.latitude, place.longitude)',
        )
        .andWhere(`${DISTANCE} <= :radius`)
        .setParameters({
          latitude: query.point.latitude,
          longitude: query.point.longitude,
          radius: query.radiusMeters,
        })
        .orderBy('distance', 'ASC')
        .addOrderBy('place.id', 'ASC')
        .limit(query.limit);
      if (query.kind !== undefined) {
        builder.andWhere('place.kind = :kind', { kind: query.kind });
      }
      return builder.getRawAndEntities<{ distance: number | string }>();
    });
    return entities.map((row, index) => ({
      place: TypeOrmPlaceStore.placeOf(row),
      distanceMeters: Number(raw[index]?.distance),
    }));
  }

  private static rowOf(place: Place): PlaceEntity {
    const row = new PlaceEntity();
    row.id = place.id;
    row.version = 1;
    Object.assign(row, TypeOrmPlaceStore.fieldsOf(place));
    return row;
  }

  private static fieldsOf(
    place: Place,
  ): Pick<
    PlaceEntity,
    | 'kind'
    | 'parentId'
    | 'name'
    | 'countryCode'
    | 'timeZone'
    | 'latitude'
    | 'longitude'
  > {
    return {
      kind: place.kind,
      parentId: place.parentId,
      name: place.name,
      countryCode: place.countryCode,
      timeZone: place.timeZone,
      latitude: place.location?.latitude ?? null,
      longitude: place.location?.longitude ?? null,
    };
  }

  private static placeOf(row: PlaceEntity): Place {
    return {
      id: row.id,
      kind: row.kind as PlaceKind,
      parentId: row.parentId,
      name: row.name,
      countryCode: row.countryCode,
      timeZone: row.timeZone,
      location:
        row.latitude === null || row.longitude === null
          ? null
          : { latitude: row.latitude, longitude: row.longitude },
    };
  }
}
