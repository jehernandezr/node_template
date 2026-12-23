import { PlaceKind } from '../../../place-kind.enum.ts';
import type { Place } from '../../../place-types.ts';

/** Places of a cinema chain in Colombia: the country, two cities and four theaters. */
export class PlaceSamples {
  static readonly BOGOTA_CENTER = { latitude: 4.6533, longitude: -74.0836 };

  /**
   * Builds the sample tree with fresh ids.
   * @param nextId Gives each id.
   * @returns Every place, parents first.
   */
  static colombia(nextId: () => string): {
    readonly all: readonly Place[];
    readonly country: Place;
    readonly bogota: Place;
    readonly andino: Place;
    readonly titan: Place;
    readonly unicentro: Place;
    readonly medellinTheater: Place;
  } {
    const zone = 'America/Bogota';
    const country: Place = {
      id: nextId(),
      kind: PlaceKind.Country,
      parentId: null,
      name: 'Colombia',
      countryCode: 'CO',
      timeZone: zone,
      location: null,
    };
    const city = (
      name: string,
      latitude: number,
      longitude: number,
    ): Place => ({
      id: nextId(),
      kind: PlaceKind.City,
      parentId: country.id,
      name,
      countryCode: 'CO',
      timeZone: zone,
      location: { latitude, longitude },
    });
    const bogota = city('Bogota', 4.711, -74.0721);
    const medellin = city('Medellin', 6.2442, -75.5812);
    const venue = (
      parent: Place,
      name: string,
      latitude: number,
      longitude: number,
    ): Place => ({
      id: nextId(),
      kind: PlaceKind.Venue,
      parentId: parent.id,
      name,
      countryCode: 'CO',
      timeZone: zone,
      location: { latitude, longitude },
    });
    const andino = venue(bogota, 'Andino', 4.6668, -74.0526);
    const titan = venue(bogota, 'Titan Plaza', 4.6946, -74.0863);
    const unicentro = venue(bogota, 'Unicentro', 4.7024, -74.0417);
    const medellinTheater = venue(medellin, 'Santafe', 6.1962, -75.5735);
    return {
      all: [
        country,
        bogota,
        medellin,
        andino,
        titan,
        unicentro,
        medellinTheater,
      ],
      country,
      bogota,
      andino,
      titan,
      unicentro,
      medellinTheater,
    };
  }
}
