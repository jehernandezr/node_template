import { ShardingErrorCode } from '@platform/sharding';
import { PersistenceErrorCode } from '../errors/persistence-error-code.enum.ts';
import { TenantMaintenanceSession } from '../tenant-maintenance-session.ts';

describe('TenantMaintenanceSession.requireEveryShard', () => {
  it('asks to repeat the maintenance when a shard did not run because of a tenant move', () => {
    expect(() =>
      TenantMaintenanceSession.requireEveryShard({
        results: [{ shard: 'shard_0', value: 1 }],
        failures: [
          {
            shard: 'shard_1',
            timedOut: false,
            code: ShardingErrorCode.TenantMigrating,
          },
        ],
        partial: true,
      }),
    ).toThrow(
      expect.objectContaining({
        code: ShardingErrorCode.TenantMigrating,
        details: { shard: 'shard_1' },
      }),
    );
  });

  it('lets the maintenance through when every shard ran or failed for another reason', () => {
    expect(() =>
      TenantMaintenanceSession.requireEveryShard({
        results: [{ shard: 'shard_0', value: 1 }],
        failures: [
          {
            shard: 'shard_1',
            timedOut: false,
            code: PersistenceErrorCode.QueryFailed,
          },
        ],
        partial: true,
      }),
    ).not.toThrow();
  });
});

describe('TenantMaintenanceSession.rows and total', () => {
  const failure = {
    shard: 'shard_2',
    timedOut: true,
    code: PersistenceErrorCode.QueryFailed,
  };

  it('joins the rows of the shards that answered, in shard order', () => {
    expect(
      TenantMaintenanceSession.rows({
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
      TenantMaintenanceSession.total({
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
