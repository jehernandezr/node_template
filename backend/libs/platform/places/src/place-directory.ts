import { PlacesError } from './errors/places-error.ts';
import { GeoPoints } from './geo-points.ts';
import { PlaceKind } from './place-kind.enum.ts';
import { PlaceStore } from './place-store.ts';
import { PlaceTimes } from './place-times.ts';
import type { NearbyPlace, NearbyQuery, Place } from './place-types.ts';

/** Countries, regions, cities and venues of a tenant, checked before they are kept, and the "near me" search. */
export class PlaceDirectory {
  static readonly MAX_NAME = 200;
  static readonly MAX_RADIUS_METERS = 500_000;
  static readonly MAX_RESULTS = 100;
  private static readonly COUNTRY_CODE = /^[A-Z]{2}$/;

  constructor(private readonly store: PlaceStore) {}

  /**
   * Checks and keeps a place: a name, an ISO 3166-1 alpha-2 country, an IANA zone and, if given, a valid location. A
   * country has no parent and every other place has one.
   * @param place The place.
   * @throws PlacesError `INVALID_PLACE`, `UNKNOWN_TIME_ZONE`.
   */
  async save(place: Place): Promise<void> {
    const name = place.name.trim();
    if (name.length === 0 || name.length > PlaceDirectory.MAX_NAME) {
      throw PlacesError.invalidPlace(
        `the name has 1 to ${PlaceDirectory.MAX_NAME} characters`,
      );
    }
    if (!PlaceDirectory.COUNTRY_CODE.test(place.countryCode)) {
      throw PlacesError.invalidPlace(
        'the country is an ISO 3166-1 alpha-2 code',
      );
    }
    if ((place.kind === PlaceKind.Country) !== (place.parentId === null)) {
      throw PlacesError.invalidPlace('only a country has no parent');
    }
    if (place.location !== null && !GeoPoints.isValid(place.location)) {
      throw PlacesError.invalidPlace('the coordinates are out of range');
    }
    PlaceTimes.check(place.timeZone);
    await this.store.save({ ...place, name });
  }

  /**
   * Reads a place.
   * @param placeId Its id.
   * @returns The place, or `null`.
   */
  find(placeId: string): Promise<Place | null> {
    return this.store.find(placeId);
  }

  /**
   * Lists what a place contains, such as the venues of a city.
   * @param parentId The parent.
   * @returns The children, by name.
   */
  children(parentId: string): Promise<readonly Place[]> {
    return this.store.children(parentId);
  }

  /**
   * Finds places near a point, nearest first, such as the theaters near the customer.
   * @param query Point, radius up to 500 km, optional kind and up to 100 results.
   * @returns The places and their distance in meters.
   * @throws PlacesError `INVALID_PLACE` for a bad point, radius or limit.
   */
  near(query: NearbyQuery): Promise<readonly NearbyPlace[]> {
    if (!GeoPoints.isValid(query.point)) {
      throw PlacesError.invalidPlace('the coordinates are out of range');
    }
    if (
      !(query.radiusMeters > 0) ||
      query.radiusMeters > PlaceDirectory.MAX_RADIUS_METERS
    ) {
      throw PlacesError.invalidPlace(
        `the radius is over 0 and up to ${PlaceDirectory.MAX_RADIUS_METERS} m`,
      );
    }
    if (
      !Number.isInteger(query.limit) ||
      query.limit < 1 ||
      query.limit > PlaceDirectory.MAX_RESULTS
    ) {
      throw PlacesError.invalidPlace(
        `the limit is 1 to ${PlaceDirectory.MAX_RESULTS}`,
      );
    }
    return this.store.near(query);
  }
}
