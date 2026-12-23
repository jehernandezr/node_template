import { GeoPoints } from './geo-points.ts';
import { PlaceStore } from './place-store.ts';
import type { NearbyPlace, NearbyQuery, Place } from './place-types.ts';

/** `PlaceStore` in memory for one tenant, measuring by haversine, for local runs and tests. */
export class InMemoryPlaceStore extends PlaceStore {
  private readonly places = new Map<string, Place>();

  override async save(place: Place): Promise<void> {
    this.places.set(place.id, place);
  }

  override async find(placeId: string): Promise<Place | null> {
    return this.places.get(placeId) ?? null;
  }

  override async children(parentId: string): Promise<readonly Place[]> {
    return [...this.places.values()]
      .filter((place) => place.parentId === parentId)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  override async near(query: NearbyQuery): Promise<readonly NearbyPlace[]> {
    return [...this.places.values()]
      .flatMap((place) =>
        place.location === null ||
        (query.kind !== undefined && place.kind !== query.kind)
          ? []
          : [
              {
                place,
                distanceMeters: GeoPoints.distanceMeters(
                  query.point,
                  place.location,
                ),
              },
            ],
      )
      .filter((found) => found.distanceMeters <= query.radiusMeters)
      .sort((a, b) => a.distanceMeters - b.distanceMeters)
      .slice(0, query.limit);
  }
}
