import { AsideHarness } from '@platform/cache/test-utils';
import { DatabaseFlagStore } from '../database-flag-store.ts';
import type { FlagRule } from '../flag-rule.ts';
import { InMemoryFlagRules } from '../in-memory-flag-rules.ts';
import { CountingFlagRules, runFlagStoreContract } from './utils/index.ts';

const NEW_REPORTS: FlagRule = {
  flag: 'new_reports',
  enabled: true,
  rolloutPercent: 10,
};

const LOG_DEBUG: FlagRule = {
  flag: 'log_debug',
  enabled: false,
  rolloutPercent: 0,
};

runFlagStoreContract(
  'DatabaseFlagStore',
  (rules) =>
    new DatabaseFlagStore(
      new InMemoryFlagRules(rules),
      new AsideHarness().aside,
    ),
);

describe('DatabaseFlagStore', () => {
  let harness: AsideHarness;
  let stored: CountingFlagRules;
  let store: DatabaseFlagStore;

  beforeEach(() => {
    harness = new AsideHarness();
    stored = new CountingFlagRules([NEW_REPORTS]);
    store = new DatabaseFlagStore(stored, harness.aside, [LOG_DEBUG]);
  });

  it('reads the database once and then the cache', async () => {
    await store.rules();
    await harness.settle();

    await expect(store.rules()).resolves.toEqual([LOG_DEBUG, NEW_REPORTS]);
    expect(stored.reads).toBe(1);
  });

  it('serves a rule put on another instance on the next read', async () => {
    const other = new DatabaseFlagStore(stored, harness.aside);
    await store.rules();
    await harness.settle();
    const widened = { ...NEW_REPORTS, rolloutPercent: 60 };

    await other.put(widened);

    await expect(store.rules()).resolves.toEqual([LOG_DEBUG, widened]);
  });

  it('stops serving a removed rule', async () => {
    await store.rules();
    await harness.settle();

    await expect(store.remove('new_reports')).resolves.toBe(true);

    await expect(store.rules()).resolves.toEqual([LOG_DEBUG]);
  });

  it('lets a stored rule replace the configured default of its flag', async () => {
    const enabled = { ...LOG_DEBUG, enabled: true };

    await store.put(enabled);

    await expect(store.rules()).resolves.toEqual([enabled, NEW_REPORTS]);
  });

  it('reads the database when the cache is down', async () => {
    harness.cache.fail();

    await expect(store.rules()).resolves.toEqual([LOG_DEBUG, NEW_REPORTS]);
    expect(harness.reporter.errors.length).toBeGreaterThan(0);
  });
});
