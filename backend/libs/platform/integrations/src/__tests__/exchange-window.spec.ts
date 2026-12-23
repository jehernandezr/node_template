import {
  DurationMs,
  JobScheduleKind,
  type JobSchedule,
} from '@platform/kernel';
import { FixedClock, JobContexts } from '@platform/kernel/test-utils';
import { ExchangeWindowJob } from '../windows/exchange-window-job.ts';
import { ExchangeWindow } from '../windows/exchange-window.ts';

const MONDAY_UTC_MIDNIGHT = (() => {
  const start = new FixedClock().now();
  const daysToMonday = (8 - start.getUTCDay()) % 7;
  return new Date(
    Date.UTC(
      start.getUTCFullYear(),
      start.getUTCMonth(),
      start.getUTCDate() + daysToMonday,
    ),
  );
})();

const at = (days: number, hours: number, minutes = 0): Date =>
  new Date(
    MONDAY_UTC_MIDNIGHT.getTime() +
      days * DurationMs.Day +
      hours * DurationMs.Hour +
      minutes * DurationMs.Minute,
  );

const holiday = new Date(MONDAY_UTC_MIDNIGHT.getTime() + DurationMs.Day)
  .toISOString()
  .slice(0, 10);

const window = new ExchangeWindow({
  opensAt: '08:00',
  closesAt: '16:30',
  timeZone: 'America/Bogota',
  weekdays: [1, 2, 3, 4, 5],
  holidays: [holiday],
});

/** Counts the exchanges a run makes. */
class CountingJob extends ExchangeWindowJob {
  readonly name = 'partner.exchange';
  readonly schedule: JobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 60_000,
  };
  exchanges = 0;

  constructor(clock: FixedClock) {
    super(window, clock);
  }

  protected override async exchange(): Promise<void> {
    this.exchanges += 1;
  }
}

describe('ExchangeWindow', () => {
  it('opens on a working day between its local hours, five hours behind UTC in Bogota', () => {
    expect(window.isOpen(at(0, 13))).toBe(true);
    expect(window.isOpen(at(0, 12, 59))).toBe(false);
    expect(window.isOpen(at(0, 21, 29))).toBe(true);
    expect(window.isOpen(at(0, 21, 30))).toBe(false);
  });

  it('stays closed on a holiday and at the weekend', () => {
    expect(window.isOpen(at(1, 15))).toBe(false);
    expect(window.isOpen(at(5, 15))).toBe(false);
    expect(window.localDay(at(1, 15))).toBe(holiday);
  });

  it('runs the exchange of a job only while the window is open', async () => {
    const clock = new FixedClock(at(0, 15));
    const job = new CountingJob(clock);

    await job.run(JobContexts.live());
    clock.set(at(0, 22));
    await job.run(JobContexts.live());

    expect(job.exchanges).toBe(1);
  });
});
