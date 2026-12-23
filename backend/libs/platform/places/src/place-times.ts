import { DurationMs } from '@platform/kernel';
import { PlacesError } from './errors/places-error.ts';
import type { LocalTime } from './place-types.ts';

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Converts between UTC instants and the wall clock of an IANA zone, with the zone rules of the runtime, so daylight
 * saving is handled where a place has it. Times are stored in UTC and shown in the zone of the place.
 */
export class PlaceTimes {
  /**
   * Fails unless the zone is an IANA name the runtime knows.
   * @param timeZone Such as `America/Bogota`.
   * @throws PlacesError `UNKNOWN_TIME_ZONE`.
   */
  static check(timeZone: string): void {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone });
    } catch {
      throw PlacesError.unknownTimeZone(timeZone);
    }
  }

  /**
   * Shows an instant on the wall clock of a zone.
   * @param instant The moment, in UTC.
   * @param timeZone The zone of the place.
   * @returns Date as `YYYY-MM-DD`, time as `HH:mm` and the offset as `±HH:mm`.
   */
  static localOf(instant: Date, timeZone: string): LocalTime {
    PlaceTimes.check(timeZone);
    const parts = PlaceTimes.partsOf(instant, timeZone);
    const minutes = PlaceTimes.offsetMinutesOf(instant, timeZone);
    const sign = minutes < 0 ? '-' : '+';
    const hours = String(Math.floor(Math.abs(minutes) / 60)).padStart(2, '0');
    const rest = String(Math.abs(minutes) % 60).padStart(2, '0');
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      time: `${parts.hour}:${parts.minute}`,
      offset: `${sign}${hours}:${rest}`,
    };
  }

  /**
   * The instant a wall-clock date and time of a zone stands for. A time skipped by a daylight saving jump moves
   * forward by the jump; a time that happens twice is the first one.
   * @param date `YYYY-MM-DD`.
   * @param time `HH:mm`.
   * @param timeZone The zone of the place.
   * @returns The instant, in UTC.
   * @throws PlacesError `INVALID_LOCAL_TIME`, `UNKNOWN_TIME_ZONE`.
   */
  static instantOf(date: string, time: string, timeZone: string): Date {
    PlaceTimes.check(timeZone);
    const day = DATE.exec(date);
    const clock = TIME.exec(time);
    if (day === null || clock === null) {
      throw PlacesError.invalidLocalTime(`${date} ${time}`);
    }
    const wall = Date.UTC(
      Number(day[1]),
      Number(day[2]) - 1,
      Number(day[3]),
      Number(clock[1]),
      Number(clock[2]),
    );
    if (new Date(wall).toISOString().slice(0, 10) !== date) {
      throw PlacesError.invalidLocalTime(date);
    }
    const first = PlaceTimes.offsetMinutesOf(new Date(wall), timeZone);
    const candidate = wall - first * DurationMs.Minute;
    const second = PlaceTimes.offsetMinutesOf(new Date(candidate), timeZone);
    if (second === first) {
      return new Date(candidate);
    }
    const adjusted = new Date(wall - second * DurationMs.Minute);
    const shown = PlaceTimes.localOf(adjusted, timeZone);
    return shown.date === date && shown.time === time
      ? adjusted
      : new Date(candidate);
  }

  private static offsetMinutesOf(instant: Date, timeZone: string): number {
    const parts = PlaceTimes.partsOf(instant, timeZone);
    const wall = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    );
    const floored = instant.getTime() - (instant.getTime() % DurationMs.Minute);
    return Math.round((wall - floored) / DurationMs.Minute);
  }

  private static partsOf(
    instant: Date,
    timeZone: string,
  ): Record<'year' | 'month' | 'day' | 'hour' | 'minute', string> {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(instant);
    const of = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '00';
    return {
      year: of('year'),
      month: of('month'),
      day: of('day'),
      hour: of('hour'),
      minute: of('minute'),
    };
  }
}
