/** When a partner takes files: the local hours of its working days, in its time zone, except its holidays. */
export interface ExchangeWindowSpec {
  /** Local time it opens, `HH:mm`. */
  readonly opensAt: string;
  /** Local time it closes, `HH:mm`, after `opensAt`; the window does not include it. */
  readonly closesAt: string;
  /** IANA time zone of the partner, such as `America/Bogota`. */
  readonly timeZone: string;
  /** ISO weekdays it works: 1 is Monday and 7 is Sunday. */
  readonly weekdays: readonly number[];
  /** Local days it does not work, `YYYY-MM-DD`, such as the bank holidays of the year. */
  readonly holidays: readonly string[];
}

/**
 * The window a partner exchanges files in, such as the cycles of a clearing house: open on its working days between
 * two local times, closed on its holidays.
 */
export class ExchangeWindow {
  private static readonly WEEKDAYS: Readonly<Record<string, number>> = {
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
    Sun: 7,
  };

  private readonly format: Intl.DateTimeFormat;

  /** @param spec Hours, time zone, working days and holidays. */
  constructor(private readonly spec: ExchangeWindowSpec) {
    this.format = new Intl.DateTimeFormat('en-US', {
      timeZone: spec.timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    });
  }

  /**
   * Whether the window is open at an instant.
   * @param now Instant to check.
   * @returns `true` on a working day that is not a holiday, from `opensAt` until before `closesAt`, local time.
   */
  isOpen(now: Date): boolean {
    const local = this.local(now);
    return (
      this.spec.weekdays.includes(local.weekday) &&
      !this.spec.holidays.includes(local.day) &&
      local.time >= this.spec.opensAt &&
      local.time < this.spec.closesAt
    );
  }

  /**
   * The local day of an instant in the partner's time zone.
   * @param now Instant.
   * @returns The day, `YYYY-MM-DD`.
   */
  localDay(now: Date): string {
    return this.local(now).day;
  }

  private local(now: Date): { day: string; time: string; weekday: number } {
    const parts = Object.fromEntries(
      this.format.formatToParts(now).map((part) => [part.type, part.value]),
    );
    return {
      day: `${parts['year']}-${parts['month']}-${parts['day']}`,
      time: `${parts['hour']}:${parts['minute']}`,
      weekday: ExchangeWindow.WEEKDAYS[parts['weekday'] ?? ''] ?? 0,
    };
  }
}
