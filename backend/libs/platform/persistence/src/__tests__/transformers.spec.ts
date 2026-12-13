import { TimestampTransformer } from '../transformers/timestamp-transformer.ts';

describe('TimestampTransformer', () => {
  const transformer = new TimestampTransformer();

  it('keeps a Date as it is', () => {
    const instant = new Date('2026-11-14T10:00:00.000Z');

    expect(transformer.from(instant)).toBe(instant);
  });

  it('turns an ISO text from the driver into a Date', () => {
    const value = transformer.from('2026-11-14T10:00:00.000Z');

    expect(value).toBeInstanceOf(Date);
    expect(value?.toISOString()).toBe('2026-11-14T10:00:00.000Z');
  });

  it('passes null and undefined through in both directions', () => {
    expect(transformer.from(null)).toBeNull();
    expect(transformer.from(undefined)).toBeUndefined();
    expect(transformer.to(null)).toBeNull();
    expect(transformer.to(undefined)).toBeUndefined();
  });

  it('writes the Date unchanged', () => {
    const instant = new Date('2026-11-14T10:00:00.000Z');

    expect(transformer.to(instant)).toBe(instant);
  });
});
