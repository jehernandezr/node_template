import { DerivedIds } from '../derived-ids.js';

const SOURCE = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9e01';

describe('DerivedIds', () => {
  it('derives the same UUIDv7 with the timestamp of the source for the same source and key', () => {
    const id = DerivedIds.derive(SOURCE, 'email');

    expect(id).toBe(DerivedIds.derive(SOURCE, 'email'));
    expect(id).toMatch(
      /^0192f1b4-7c3a-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('derives different ids for different keys of the same source', () => {
    expect(DerivedIds.derive(SOURCE, 'email')).not.toBe(
      DerivedIds.derive(SOURCE, 'push'),
    );
  });

  it('sorts a derived id with its source, after every id of an earlier millisecond and before a later one', () => {
    const earlier = '0192f1b4-7c39-7fff-bfff-ffffffffffff';
    const later = '0192f1b4-7c3b-7000-8000-000000000000';

    const ids = [later, DerivedIds.derive(SOURCE, 'push'), earlier].sort();

    expect(ids).toEqual([earlier, DerivedIds.derive(SOURCE, 'push'), later]);
  });
});
