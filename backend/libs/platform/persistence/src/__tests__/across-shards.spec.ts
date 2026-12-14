import { FixedClock } from '@platform/kernel/test-utils';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import { type TransactionManager } from '@platform/kernel';
import { ShardingErrorCode } from '@platform/sharding';
import { AcrossShards } from '../across-shards.ts';
import { PersistenceError } from '../errors/persistence-error.ts';
import type { ShardLocation } from '../model/shard-location.ts';
import { ShardDataSources } from '../shard-data-sources.ts';
import { FakeDataSourceFactory } from './utils/doubles/fake-data-source-factory.ts';
import { FakeInstanceEndpointResolver } from './utils/doubles/fake-instance-endpoint-resolver.ts';
import { FakeTransactionManager } from './utils/doubles/fake-transaction-manager.ts';
import { StaticShardLister } from './utils/doubles/static-shard-lister.ts';
import { LogLevel } from '@platform/observability';
import { RecordingLogger } from '@platform/observability/test-utils';

const SHARDS: readonly ShardLocation[] = [
  { logicalShard: 'svc_shard_1', instance: 'instance-1' },
  { logicalShard: 'svc_shard_2', instance: 'instance-1' },
  { logicalShard: 'svc_shard_3', instance: 'instance-1' },
];

/** One turn through the scheduler: lets the other workers run before continuing. */
function flush(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

function buildAcross(
  shards: readonly ShardLocation[] = SHARDS,
  transactions: TransactionManager = new FakeTransactionManager(false),
  factory = new FakeDataSourceFactory(),
  logger = new RecordingLogger(),
): AcrossShards {
  const sources = new ShardDataSources(
    factory,
    new FakeInstanceEndpointResolver(),
    new FixedClock(),
    { idleTtlMs: 60_000 },
  );
  return new AcrossShards(
    new StaticShardLister(shards),
    sources,
    transactions,
    new FixedClock(),
    logger,
  );
}

describe('AcrossShards', () => {
  describe('when every shard answers', () => {
    it('visits all shards in the order the lister gives them', async () => {
      const result = await buildAcross().run(({ location }) =>
        Promise.resolve(location.logicalShard),
      );

      expect(result.results).toEqual([
        { shard: 'svc_shard_1', value: 'svc_shard_1' },
        { shard: 'svc_shard_2', value: 'svc_shard_2' },
        { shard: 'svc_shard_3', value: 'svc_shard_3' },
      ]);
      expect(result.failures).toEqual([]);
      expect(result.partial).toBe(false);
    });
  });

  describe('with a concurrency of two', () => {
    it('never has more than two shards in flight', async () => {
      let running = 0;
      let peak = 0;

      await buildAcross().run(
        async () => {
          running += 1;
          peak = Math.max(peak, running);
          await flush();
          running -= 1;
          return running;
        },
        { concurrency: 2 },
      );

      expect(peak).toBe(2);
    });
  });

  describe('when one shard throws a platform error', () => {
    it('reports it with its code and keeps the others', async () => {
      const result = await buildAcross().run(({ location }) => {
        if (location.logicalShard === 'svc_shard_2') {
          return Promise.reject(
            new PersistenceError(PersistenceErrorCode.QueryFailed, 'failed'),
          );
        }
        return Promise.resolve(location.logicalShard);
      });

      expect(result.failures).toEqual([
        {
          shard: 'svc_shard_2',
          timedOut: false,
          code: PersistenceErrorCode.QueryFailed,
        },
      ]);
      expect(result.results.map((entry) => entry.shard)).toEqual([
        'svc_shard_1',
        'svc_shard_3',
      ]);
      expect(result.partial).toBe(true);
    });
  });

  describe('when one shard throws an error that is not a platform error', () => {
    it('reports it with the code of its classified kind and logs its cause', async () => {
      const logger = new RecordingLogger();
      const result = await buildAcross(
        SHARDS,
        new FakeTransactionManager(false),
        new FakeDataSourceFactory(),
        logger,
      ).run(({ location }) =>
        location.logicalShard === 'svc_shard_1'
          ? Promise.reject(new Error('plain failure'))
          : Promise.resolve(location.logicalShard),
      );

      expect(result.failures).toEqual([
        {
          shard: 'svc_shard_1',
          timedOut: false,
          code: PersistenceErrorCode.QueryFailed,
        },
      ]);
      expect(logger.warnings).toEqual([
        {
          level: LogLevel.Warn,
          message: 'Shard walk failed on one shard',
          fields: {
            shard: 'svc_shard_1',
            code: PersistenceErrorCode.QueryFailed,
            timedOut: false,
            error: 'plain failure',
          },
        },
      ]);
    });
  });

  describe('when one shard never answers in time', () => {
    it('reports it as timed out', async () => {
      const result = await buildAcross().run(
        ({ location }) =>
          location.logicalShard === 'svc_shard_1'
            ? new Promise<string>(() => undefined)
            : Promise.resolve(location.logicalShard),
        { shardTimeoutMs: 20 },
      );

      expect(result.failures).toEqual([
        expect.objectContaining({ shard: 'svc_shard_1', timedOut: true }),
      ]);
      expect(result.partial).toBe(true);
    });
  });

  describe('when the data source of one shard never connects', () => {
    it('reports it as timed out within the shard deadline and keeps the others', async () => {
      const factory = new FakeDataSourceFactory();
      factory.hangFor('svc_shard_2');

      const result = await buildAcross(
        SHARDS,
        new FakeTransactionManager(false),
        factory,
      ).run(({ location }) => Promise.resolve(location.logicalShard), {
        shardTimeoutMs: 20,
      });

      expect(result.failures).toEqual([
        expect.objectContaining({ shard: 'svc_shard_2', timedOut: true }),
      ]);
      expect(result.results.map((entry) => entry.shard)).toEqual([
        'svc_shard_1',
        'svc_shard_3',
      ]);
    });
  });

  describe('when called inside a transaction', () => {
    it('rejects with CROSS_SHARD_TX', async () => {
      await expect(
        buildAcross(SHARDS, new FakeTransactionManager(true)).run(() =>
          Promise.resolve(1),
        ),
      ).rejects.toMatchObject({
        code: ShardingErrorCode.CrossShardTransaction,
      });
    });
  });

  describe('when the options are invalid', () => {
    it.each([[{ concurrency: 0 }], [{ shardTimeoutMs: 1.5 }]])(
      'rejects %o with INVALID_CONFIG',
      async (options) => {
        await expect(
          buildAcross().run(() => Promise.resolve(1), options),
        ).rejects.toMatchObject({
          code: PersistenceErrorCode.InvalidConfig,
        });
      },
    );
  });
});

describe('AcrossShards.rows and total', () => {
  const failure = {
    shard: 'shard_2',
    timedOut: true,
    code: PersistenceErrorCode.QueryFailed,
  };

  it('joins the rows of the shards that answered, in shard order', () => {
    expect(
      AcrossShards.rows({
        results: [
          { shard: 'shard_0', value: ['a', 'b'] },
          { shard: 'shard_1', value: ['c'] },
        ],
        failures: [failure],
        partial: true,
      }),
    ).toEqual(['a', 'b', 'c']);
  });

  it('adds up the counts of the shards that answered', () => {
    expect(
      AcrossShards.total({
        results: [
          { shard: 'shard_0', value: 2 },
          { shard: 'shard_1', value: 3 },
        ],
        failures: [failure],
        partial: true,
      }),
    ).toBe(5);
  });
});
