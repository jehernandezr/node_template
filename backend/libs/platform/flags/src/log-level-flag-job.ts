import {
  DurationMs,
  JobScheduleKind,
  ScheduledJob,
  type IntervalJobSchedule,
} from '@platform/kernel';
import {
  LogLevel,
  type LoggerPort,
  type LogLevelOverride,
} from '@platform/observability';
import type { FlagStore } from './flag-store.ts';

/** Flags the platform itself reads, beside the `FeatureFlag` enum of the contracts. */
export enum PlatformFlag {
  /** Its `variant` is the log level of the service, or of the tenants it names. */
  LogLevel = 'log-level',
}

/** Scheduled jobs of `@platform/flags`. */
export enum FlagsJob {
  ApplyLogLevel = 'flags.apply-log-level',
}

/**
 * Applies the `log-level` flag to the logger of the process every 30 seconds, in every instance. When the rule is on,
 * its `variant` is the level: for the tenants it names, or for the whole service when it names none. Its users,
 * groups, plans and rollout do not apply. A rule that is off, missing or with an unknown level leaves `LOG_LEVEL`.
 */
export class LogLevelFlagJob extends ScheduledJob {
  override readonly name: string = FlagsJob.ApplyLogLevel;
  override readonly schedule: IntervalJobSchedule = {
    kind: JobScheduleKind.Interval,
    everyMs: 30 * DurationMs.Second,
    jitterRatio: 0.1,
  };
  override readonly exclusive = false;

  private applied = '';

  /**
   * @param store Rules of the flags.
   * @param override Levels the logger reads.
   * @param logger Log of each change and of an unknown level.
   */
  constructor(
    private readonly store: FlagStore,
    private readonly override: LogLevelOverride,
    private readonly logger: LoggerPort,
  ) {
    super();
  }

  /** Reads the rule of `log-level` and sets the levels it names. Each change is logged once. */
  override async run(): Promise<void> {
    const rule = (await this.store.rules()).find(
      (candidate) => candidate.flag === PlatformFlag.LogLevel,
    );
    const on = rule?.enabled === true;
    const level = on ? LogLevelFlagJob.levelOf(rule.variant) : null;
    const tenants = level === null ? [] : [...(rule?.tenants ?? [])];
    if (level === null) {
      this.override.clear();
    } else if (tenants.length > 0) {
      this.override.set(
        null,
        new Map(tenants.map((tenant) => [tenant, level])),
      );
    } else {
      this.override.set(level, new Map());
    }
    const applied = `${on}|${rule?.variant ?? ''}|${tenants.join(',')}`;
    if (applied === this.applied) {
      return;
    }
    this.applied = applied;
    if (on && level === null) {
      this.logger.warn('Log level flag ignores an unknown level', {
        variant: rule.variant ?? null,
      });
      return;
    }
    this.logger.info('Log level flag applied', {
      level: level ?? 'LOG_LEVEL',
      tenants: tenants.length,
    });
  }

  private static levelOf(variant: string | undefined): LogLevel | null {
    return (
      Object.values(LogLevel).find((candidate) => candidate === variant) ?? null
    );
  }
}
