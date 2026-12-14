import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { DerivedIds } from '../derived-ids.ts';

const SOURCE_AT = new FixedClock().now().getTime();
const idAt = (instant: number): string =>
  new SequentialIdGenerator(new Date(instant)).next().toString();
const SOURCE = idAt(SOURCE_AT);

describe('DerivedIds', () => {
  it('derives the same UUIDv7 with the timestamp of the source for the same source and key', () => {
    const id = DerivedIds.derive(SOURCE, 'email');

    expect(id).toBe(DerivedIds.derive(SOURCE, 'email'));
    expect(id.slice(0, 13)).toBe(SOURCE.slice(0, 13));
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('derives different ids for different keys of the same source', () => {
    expect(DerivedIds.derive(SOURCE, 'email')).not.toBe(
      DerivedIds.derive(SOURCE, 'push'),
    );
  });

  it('sorts a derived id with its source, after every id of an earlier millisecond and before a later one', () => {
    const earlier = idAt(SOURCE_AT - 1);
    const later = idAt(SOURCE_AT + 1);

    const ids = [later, DerivedIds.derive(SOURCE, 'push'), earlier].sort();

    expect(ids).toEqual([earlier, DerivedIds.derive(SOURCE, 'push'), later]);
  });
});
