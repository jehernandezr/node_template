import { DurationMs } from '../duration-ms.ts';

describe('DurationMs', () => {
  it('gives each length in milliseconds', () => {
    expect([
      DurationMs.Second,
      DurationMs.Minute,
      DurationMs.Hour,
      DurationMs.Day,
    ]).toEqual([1_000, 60_000, 3_600_000, 86_400_000]);
  });
});
