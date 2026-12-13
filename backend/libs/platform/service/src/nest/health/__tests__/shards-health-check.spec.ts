import { HealthState } from '@platform/kernel';
import type { ShardLocation } from '@platform/persistence';
import { StaticShardLister } from '@platform/persistence/test-utils';
import { ShardsHealthCheck } from '../shards-health-check.ts';
import {
  ConnectionFailedError,
  HealthTestDatabases,
  ProbeErrorName,
} from './utils/index.ts';

const SHARD_A: ShardLocation = {
  logicalShard: 'svc_shard_0',
  instance: 'main',
};
const SHARD_B: ShardLocation = {
  logicalShard: 'svc_shard_1',
  instance: 'main',
};

describe('ShardsHealthCheck', () => {
  describe('when the directory lists no shards', () => {
    it('reports up without touching any shard', async () => {
      const databases = new HealthTestDatabases();
      const check = new ShardsHealthCheck(
        new StaticShardLister([]),
        databases.shards,
      );

      await expect(check.check()).resolves.toEqual({ state: HealthState.Up });
      expect(databases.opened()).toEqual([]);
    });
  });

  describe('when the directory lists shards', () => {
    it('runs the probe query on every listed shard', async () => {
      const databases = new HealthTestDatabases();
      const check = new ShardsHealthCheck(
        new StaticShardLister([SHARD_A, SHARD_B]),
        databases.shards,
      );

      await expect(check.check()).resolves.toEqual({ state: HealthState.Up });
      expect(databases.opened()).toEqual([
        SHARD_A.logicalShard,
        SHARD_B.logicalShard,
      ]);
      expect(databases.factory.queries()).toEqual(['SELECT 1', 'SELECT 1']);
    });

    it('rejects when a single shard fails', async () => {
      const error = new ConnectionFailedError();
      const databases = new HealthTestDatabases();
      databases.factory.failQueriesOn(SHARD_B.logicalShard, error);
      const check = new ShardsHealthCheck(
        new StaticShardLister([SHARD_A, SHARD_B]),
        databases.shards,
      );

      await expect(check.check()).rejects.toBe(error);
    });
  });

  describe('when the signal is already aborted', () => {
    it('rejects without listing the shards', async () => {
      const lister = new StaticShardLister([SHARD_A]);
      const databases = new HealthTestDatabases();
      const check = new ShardsHealthCheck(lister, databases.shards);

      await expect(check.check(AbortSignal.abort())).rejects.toMatchObject({
        name: ProbeErrorName.Abort,
      });
      expect(databases.opened()).toEqual([]);
    });
  });
});
