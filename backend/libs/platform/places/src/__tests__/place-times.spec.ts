import { FixedClock } from '@platform/kernel/test-utils';
import { PlacesErrorCode } from '../errors/places-error-code.enum.ts';
import { PlaceTimes } from '../place-times.ts';

const NEW_YORK = 'America/New_York';
const BOGOTA = 'America/Bogota';

describe('PlaceTimes', () => {
  it('shows an instant on the wall clock of the place', () => {
    const instant = new FixedClock().now();

    expect(PlaceTimes.localOf(instant, BOGOTA)).toEqual({
      date: '2024-12-31',
      time: '19:00',
      offset: '-05:00',
    });
    expect(PlaceTimes.localOf(instant, 'Asia/Kolkata')).toEqual({
      date: '2025-01-01',
      time: '05:30',
      offset: '+05:30',
    });
  });

  it('turns a showtime of a place into its instant and back', () => {
    const instant = PlaceTimes.instantOf('2025-01-01', '19:30', BOGOTA);

    expect(instant.toISOString()).toBe('2025-01-02T00:30:00.000Z');
    expect(PlaceTimes.localOf(instant, BOGOTA)).toMatchObject({
      date: '2025-01-01',
      time: '19:30',
    });
  });

  it('follows daylight saving where the place has it', () => {
    expect(
      PlaceTimes.instantOf('2025-07-01', '20:00', NEW_YORK).toISOString(),
    ).toBe('2025-07-02T00:00:00.000Z');
    expect(
      PlaceTimes.instantOf('2025-03-09', '02:30', NEW_YORK).toISOString(),
    ).toBe('2025-03-09T07:30:00.000Z');
    expect(
      PlaceTimes.instantOf('2025-11-02', '01:30', NEW_YORK).toISOString(),
    ).toBe('2025-11-02T05:30:00.000Z');
  });

  it('refuses unknown zones and malformed dates', () => {
    expect(() => PlaceTimes.check('Mars/Olympus')).toThrow(
      expect.objectContaining({ code: PlacesErrorCode.UnknownTimeZone }),
    );
    for (const [date, time] of [
      ['2025-02-30', '10:00'],
      ['2025-1-01', '10:00'],
      ['2025-01-01', '24:00'],
    ] as const) {
      expect(() => PlaceTimes.instantOf(date, time, BOGOTA)).toThrow(
        expect.objectContaining({ code: PlacesErrorCode.InvalidLocalTime }),
      );
    }
  });
});
