import { FixedClock } from '@platform/kernel/test-utils';
import { TimestampTransformer } from '../transformers/timestamp-transformer.ts';

describe('TimestampTransformer', () => {
  const transformer = new TimestampTransformer();

  it('keeps a Date as it is', () => {
    const instant = new FixedClock().now();

    expect(transformer.from(instant)).toBe(instant);
  });

  it('turns an ISO text from the driver into a Date', () => {
    const text = new FixedClock().now().toISOString();
    const value = transformer.from(text);

    expect(value).toBeInstanceOf(Date);
    expect(value?.toISOString()).toBe(text);
  });

  it('passes null and undefined through in both directions', () => {
    expect(transformer.from(null)).toBeNull();
    expect(transformer.from(undefined)).toBeUndefined();
    expect(transformer.to(null)).toBeNull();
    expect(transformer.to(undefined)).toBeUndefined();
  });

  it('writes the Date unchanged', () => {
    const instant = new FixedClock().now();

    expect(transformer.to(instant)).toBe(instant);
  });
});
