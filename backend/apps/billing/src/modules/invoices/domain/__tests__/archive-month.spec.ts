import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { ArchiveMonth } from '../archive-month.ts';

const clock = new FixedClock();
const NEW_YEAR = ArchiveMonth.of(clock.now()).start;
const before = (instant: Date, ms: number) => new Date(instant.getTime() - ms);

describe('ArchiveMonth', () => {
  it('places an instant in its UTC month, up to its last millisecond', () => {
    const january = ArchiveMonth.of(NEW_YEAR);

    expect(january.end.getTime() - january.start.getTime()).toBe(
      31 * DurationMs.Day,
    );
    expect(ArchiveMonth.of(before(january.end, 1)).label).toBe(january.label);
    expect(ArchiveMonth.of(january.end).start).toEqual(january.end);
  });

  it('crosses the year at December', () => {
    const december = ArchiveMonth.of(before(NEW_YEAR, 1));

    expect(december.label).toBe(`${NEW_YEAR.getUTCFullYear() - 1}-12`);
    expect(december.end).toEqual(NEW_YEAR);
  });

  it('closes the months that ended before the previous one', () => {
    const december = ArchiveMonth.of(before(NEW_YEAR, 1));
    const january = ArchiveMonth.of(NEW_YEAR);

    expect(ArchiveMonth.closedBefore(NEW_YEAR)).toEqual(december.start);
    expect(ArchiveMonth.closedBefore(before(january.end, 1))).toEqual(
      december.start,
    );
    expect(ArchiveMonth.closedBefore(january.end)).toEqual(january.start);
  });
});
