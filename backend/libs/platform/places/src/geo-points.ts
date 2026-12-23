import type { GeoPoint } from './place-types.ts';

/** Checks and measures points on Earth. */
export class GeoPoints {
  /** Mean radius of the Earth in meters (IUGG). */
  static readonly EARTH_RADIUS_METERS = 6_371_008.8;

  /**
   * Whether a point has a latitude in [-90, 90] and a longitude in [-180, 180].
   * @param point The point.
   * @returns True when both are finite and in range.
   */
  static isValid(point: GeoPoint): boolean {
    return (
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      Math.abs(point.latitude) <= 90 &&
      Math.abs(point.longitude) <= 180
    );
  }

  /**
   * Great-circle distance between two points, by the haversine formula on a sphere: within 0.5 % of the ellipsoid.
   * @param from One point.
   * @param to The other.
   * @returns Meters between them.
   */
  static distanceMeters(from: GeoPoint, to: GeoPoint): number {
    const radians = (degrees: number) => (degrees * Math.PI) / 180;
    const dLat = radians(to.latitude - from.latitude);
    const dLon = radians(to.longitude - from.longitude);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(radians(from.latitude)) *
        Math.cos(radians(to.latitude)) *
        Math.sin(dLon / 2) ** 2;
    return (
      2 * GeoPoints.EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(a)))
    );
  }
}
