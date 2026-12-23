import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PlacesErrorCode } from '../errors/places-error-code.enum.ts';
import { InMemoryPlaceStore } from '../in-memory-place-store.ts';
import { PlaceDirectory } from '../place-directory.ts';
import { PlaceKind } from '../place-kind.enum.ts';
import { PlaceSamples } from './utils/index.ts';

const setup = () => {
  const ids = new SequentialIdGenerator();
  const places = PlaceSamples.colombia(() => ids.next().toString());
  return { places, directory: new PlaceDirectory(new InMemoryPlaceStore()) };
};

describe('PlaceDirectory', () => {
  it('keeps valid places and finds the nearest venues', async () => {
    const { places, directory } = setup();
    for (const place of places.all) {
      await directory.save(place);
    }

    const found = await directory.near({
      point: PlaceSamples.BOGOTA_CENTER,
      radiusMeters: 6_000,
      kind: PlaceKind.Venue,
      limit: 5,
    });

    expect(found.map((nearby) => nearby.place.id)).toEqual([
      places.andino.id,
      places.titan.id,
    ]);
    await expect(directory.children(places.bogota.id)).resolves.toHaveLength(3);
  });

  it('refuses places that break a rule', async () => {
    const { places, directory } = setup();

    for (const bad of [
      { ...places.andino, name: ' ' },
      { ...places.andino, countryCode: 'col' },
      { ...places.andino, parentId: null },
      { ...places.country, parentId: places.bogota.id },
      { ...places.andino, location: { latitude: 91, longitude: 0 } },
    ]) {
      await expect(directory.save(bad)).rejects.toMatchObject({
        code: PlacesErrorCode.InvalidPlace,
      });
    }
    await expect(
      directory.save({ ...places.andino, timeZone: 'Bogota' }),
    ).rejects.toMatchObject({ code: PlacesErrorCode.UnknownTimeZone });
  });

  it('refuses searches out of range', async () => {
    const { directory } = setup();
    const query = {
      point: PlaceSamples.BOGOTA_CENTER,
      radiusMeters: 1_000,
      limit: 10,
    };

    for (const bad of [
      { ...query, radiusMeters: 0 },
      { ...query, radiusMeters: PlaceDirectory.MAX_RADIUS_METERS + 1 },
      { ...query, limit: 0 },
      { ...query, point: { latitude: 0, longitude: 181 } },
    ]) {
      expect(() => directory.near(bad)).toThrow(
        expect.objectContaining({ code: PlacesErrorCode.InvalidPlace }),
      );
    }
  });
});
