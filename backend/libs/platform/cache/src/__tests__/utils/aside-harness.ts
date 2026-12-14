import {
  FixedClock,
  FixedRandomSource,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';

import { CacheAside } from '../../cache-aside.ts';
import type {
  CacheAsideCollaborators,
  CacheAsideOptions,
} from '../../cache-aside-options.ts';
import { CallerWait } from '../../caller-wait.ts';
import { SingleFlight } from '../../single-flight.ts';
import { TtlJitter } from '../../ttl-jitter.ts';
import { VersionedKeyspace } from '../../versioned-keyspace.ts';
import { FakeCachePort } from './fake-cache-port.ts';
import { FakeResilience } from './fake-resilience.ts';
import { FakeTransactionManager } from './fake-transaction-manager.ts';
import { RecordingCacheErrorReporter } from './recording-cache-error-reporter.ts';

/** `CacheAside` test doubles with a fixed clock, sequential tokens and non-random jitter. */
export class AsideHarness {
  readonly clock = new FixedClock();
  readonly cache = new FakeCachePort(this.clock);
  readonly resilience = new FakeResilience();
  readonly transactions = new FakeTransactionManager();
  readonly reporter = new RecordingCacheErrorReporter();
  private readonly wait = new CallerWait(this.clock);
  readonly keyspace = new VersionedKeyspace(this.cache, {
    ids: new SequentialIdGenerator(),
  });
  /** Options the harness builds `aside` with, for a `CacheAside` subclass built the same way. */
  readonly options: CacheAsideOptions = { resilience: this.resilience };
  /** Collaborators the harness builds `aside` with, for a `CacheAside` subclass built the same way. */
  readonly collaborators: CacheAsideCollaborators = {
    transactions: this.transactions,
    reporter: this.reporter,
    jitter: new TtlJitter(new FixedRandomSource([0.5])),
    wait: this.wait,
    singleFlight: new SingleFlight(this.wait),
  };
  readonly aside = new CacheAside(
    this.cache,
    this.keyspace,
    this.options,
    this.collaborators,
  );

  /** Lets background writes run: microtasks only, no timers. */
  async settle(): Promise<void> {
    for (let turn = 0; turn < 20; turn += 1) {
      await Promise.resolve();
    }
  }
}
