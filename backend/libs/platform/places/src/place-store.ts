import type { NearbyPlace, NearbyQuery, Place } from './place-types.ts';

/** Port where the places of a tenant are kept and searched by distance. The tenant is the one of the request context. */
export abstract class PlaceStore {
  /**
   * Creates or replaces a place.
   * @param place The place, already checked.
   */
  abstract save(place: Place): Promise<void>;

  /**
   * Reads a place.
   * @param placeId Its id.
   * @returns The place, or `null`.
   */
  abstract find(placeId: string): Promise<Place | null>;

  /**
   * Lists the places directly inside another, such as the venues of a city.
   * @param parentId The parent.
   * @returns The children, by name.
   */
  abstract children(parentId: string): Promise<readonly Place[]>;

  /**
   * Finds the places with a location within a radius of a point, nearest first.
   * @param query Point, radius, optional kind and how many.
   * @returns The places and their distance.
   */
  abstract near(query: NearbyQuery): Promise<readonly NearbyPlace[]>;
}
