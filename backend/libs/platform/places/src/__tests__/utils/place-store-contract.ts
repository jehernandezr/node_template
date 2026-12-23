import { PlaceKind } from '../../place-kind.enum.ts';
import type { PlaceStore } from '../../place-store.ts';
import { PlaceSamples } from './samples/place-samples.ts';

/** The store under test, empty, for one tenant, and a source of ids it accepts. */
export interface PlaceStoreFixture {
  readonly store: PlaceStore;
  readonly nextId: () => string;
}

/**
 * Behaviour every `PlaceStore` adapter shares.
 * @param name Name of the adapter.
 * @param create Creates an empty store.
 */
export function runPlaceStoreContract(
  name: string,
  create: () => PlaceStoreFixture | Promise<PlaceStoreFixture>,
): void {
  describe(`PlaceStore contract: ${name}`, () => {
    let fixture: PlaceStoreFixture;
    let places: ReturnType<typeof PlaceSamples.colombia>;

    beforeEach(async () => {
      fixture = await create();
      places = PlaceSamples.colombia(fixture.nextId);
      for (const place of places.all) {
        await fixture.store.save(place);
      }
    });

    it('reads back a place and replaces it on save', async () => {
      await expect(fixture.store.find(places.andino.id)).resolves.toEqual(
        places.andino,
      );

      await fixture.store.save({ ...places.andino, name: 'Andino Gold' });

      await expect(fixture.store.find(places.andino.id)).resolves.toMatchObject(
        { name: 'Andino Gold' },
      );
      await expect(fixture.store.find(fixture.nextId())).resolves.toBeNull();
    });

    it('lists the children of a place by name', async () => {
      const children = await fixture.store.children(places.bogota.id);

      expect(children.map((place) => place.name)).toEqual([
        'Andino',
        'Titan Plaza',
        'Unicentro',
      ]);
    });

    it('finds the venues near a point, nearest first, within the radius', async () => {
      const found = await fixture.store.near({
        point: PlaceSamples.BOGOTA_CENTER,
        radiusMeters: 10_000,
        kind: PlaceKind.Venue,
        limit: 10,
      });

      expect(found.map((nearby) => nearby.place.name)).toEqual([
        'Andino',
        'Titan Plaza',
        'Unicentro',
      ]);
      expect(found[0]?.distanceMeters).toBeGreaterThan(3_600);
      expect(found[0]?.distanceMeters).toBeLessThan(3_900);
    });

    it('limits the results and keeps the other kinds out', async () => {
      const found = await fixture.store.near({
        point: PlaceSamples.BOGOTA_CENTER,
        radiusMeters: 500_000,
        kind: PlaceKind.Venue,
        limit: 2,
      });
      const cities = await fixture.store.near({
        point: PlaceSamples.BOGOTA_CENTER,
        radiusMeters: 500_000,
        kind: PlaceKind.City,
        limit: 10,
      });

      expect(found).toHaveLength(2);
      expect(cities.map((nearby) => nearby.place.name)).toEqual([
        'Bogota',
        'Medellin',
      ]);
    });
  });
}
