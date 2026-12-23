import type { PlaceKind } from './place-kind.enum.ts';

/** A point on Earth in degrees (WGS 84). */
export interface GeoPoint {
  readonly latitude: number;
  readonly longitude: number;
}

/**
 * A country, region, city or venue, inside its parent. Each place has its IANA time zone, so a time is stored in UTC
 * and shown in the zone of the place where it happens.
 */
export interface Place {
  readonly id: string;
  readonly kind: PlaceKind;
  readonly parentId: string | null;
  readonly name: string;
  readonly countryCode: string;
  readonly timeZone: string;
  readonly location: GeoPoint | null;
}

/** Places within a radius of a point, optionally of one kind. */
export interface NearbyQuery {
  readonly point: GeoPoint;
  readonly radiusMeters: number;
  readonly kind?: PlaceKind;
  readonly limit: number;
}

/** A place found near a point and how far it is. */
export interface NearbyPlace {
  readonly place: Place;
  readonly distanceMeters: number;
}

/** A wall-clock moment in a zone: the date, the time and the zone offset in force then. */
export interface LocalTime {
  readonly date: string;
  readonly time: string;
  readonly offset: string;
}
