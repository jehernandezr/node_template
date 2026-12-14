import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PersistenceErrorCode } from '@platform/persistence';
import { TenantStatus } from '@platform/sharding';
import { ShardDirectoryEntity } from '../entities/shard-directory.entity.ts';
import { PlacementMapper } from '../stores/placement.mapper.ts';

const ids = new SequentialIdGenerator();
const TENANT_ID = ids.next().toString();

function aRow(
  overrides: Partial<Record<keyof ShardDirectoryEntity, unknown>> = {},
): ShardDirectoryEntity {
  return Object.assign(new ShardDirectoryEntity(), {
    tenantId: TENANT_ID,
    region: 'eu-west-1',
    shardGroup: ['shard-1'],
    status: TenantStatus.Active,
    version: 3,
    dedicated: false,
    updatedAt: new FixedClock().now(),
    ...overrides,
  });
}

describe('PlacementMapper', () => {
  describe('when the row is well formed', () => {
    it('maps it to a placement with a copy of the shard group', () => {
      const entity = aRow({ shardGroup: ['shard-1', 'shard-2'] });

      const placement = PlacementMapper.toPlacement(entity);

      expect(placement).toEqual({
        tenantId: TENANT_ID,
        region: 'eu-west-1',
        shardGroup: ['shard-1', 'shard-2'],
        status: TenantStatus.Active,
        version: 3,
        dedicated: false,
      });
      expect(placement.shardGroup).not.toBe(entity.shardGroup);
    });
  });

  describe('when the row has an invalid shape', () => {
    it.each([
      ['an empty shard group', { shardGroup: [] }],
      ['a shard group that is not an array', { shardGroup: 'shard-1' }],
      ['an empty shard id', { shardGroup: [''] }],
      ['a status that is not a TenantStatus', { status: 'paused' }],
      ['a negative version', { version: -1 }],
      ['a version that is not an integer', { version: 1.5 }],
      ['a dedicated flag that is not a boolean', { dedicated: 'yes' }],
    ])('rejects %s with PersistenceCorruptRow', (_name, overrides) => {
      expect(() => PlacementMapper.toPlacement(aRow(overrides))).toThrow(
        expect.objectContaining({
          code: PersistenceErrorCode.CorruptRow,
        }),
      );
    });
  });
});
