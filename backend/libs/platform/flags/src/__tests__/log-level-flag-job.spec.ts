import { LogLevel, LogLevelOverride } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';
import type { FlagRule } from '../flag-rule.ts';
import { InMemoryFlagStore } from '../in-memory-flag-store.ts';
import { LogLevelFlagJob } from '../log-level-flag-job.ts';
import { PlatformFlag } from '../platform-flag.enum.ts';

const DEBUG_RULE: FlagRule = {
  flag: PlatformFlag.LogLevel,
  enabled: true,
  rolloutPercent: 0,
  variant: LogLevel.Debug,
};

describe('LogLevelFlagJob', () => {
  let store: InMemoryFlagStore;
  let override: LogLevelOverride;
  let logger: RecordingLogger;
  let job: LogLevelFlagJob;

  beforeEach(() => {
    store = new InMemoryFlagStore();
    override = new LogLevelOverride();
    logger = new RecordingLogger();
    job = new LogLevelFlagJob(store, override, logger);
  });

  it('sets the level of the whole service when the rule names no tenant', async () => {
    store.put(DEBUG_RULE);

    await job.run();

    expect(override.levelFor(undefined)).toBe(LogLevel.Debug);
    expect(override.levelFor('tenant-a')).toBe(LogLevel.Debug);
  });

  it('sets the level of the named tenants only', async () => {
    store.put({ ...DEBUG_RULE, tenants: ['tenant-a'] });

    await job.run();

    expect(override.levelFor('tenant-a')).toBe(LogLevel.Debug);
    expect(override.levelFor('tenant-b')).toBeNull();
    expect(override.levelFor(undefined)).toBeNull();
  });

  it('goes back to LOG_LEVEL once the rule is off', async () => {
    store.put(DEBUG_RULE);
    await job.run();

    store.put({ ...DEBUG_RULE, enabled: false });
    await job.run();

    expect(override.levelFor(undefined)).toBeNull();
  });

  it('ignores an unknown level and warns once', async () => {
    store.put({ ...DEBUG_RULE, variant: 'verbose' });

    await job.run();
    await job.run();

    expect(override.levelFor(undefined)).toBeNull();
    expect(logger.warnings).toHaveLength(1);
  });

  it('logs each change once', async () => {
    store.put(DEBUG_RULE);

    await job.run();
    await job.run();
    store.remove(PlatformFlag.LogLevel);
    await job.run();

    expect(logger.infos.map((entry) => entry.fields?.['level'])).toEqual([
      LogLevel.Debug,
      'LOG_LEVEL',
    ]);
  });
});
