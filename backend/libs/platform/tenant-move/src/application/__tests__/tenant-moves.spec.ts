import type { TenantMoveRef } from '@contracts/platform';
import type { ShardLister, ShardLocation } from '@platform/persistence';
import {
  TenantWriteGate,
  type DirectoryStore,
  type PlacementTransition,
  type ShardRouter,
} from '@platform/sharding';
import { TenantMoveErrorCode } from '../../errors/tenant-move-error-code.enum.js';
import type { TenantMoveTargets } from '../../targets/tenant-move-targets.js';
import type { TenantDataTransfer } from '../../transfer/tenant-data-transfer.js';
import type { TenantMoveActivity } from '../tenant-move-activity.js';
import type { TenantMoveFence } from '../tenant-move-fence.js';
import { TenantMoveShards } from '../tenant-move-shards.js';
import { TenantMoves } from '../tenant-moves.js';

const MOVE: TenantMoveRef = {
  moveId: '01941f29-7c00-7000-8000-0000000000a2',
  tenantId: '01941f29-7c00-7000-8000-000000000001',
  targetGroup: 'group-b',
  targetRegion: 'us',
};

/** A dependency the case must never reach: any use of it fails the test. */
class Unreachable {
  /**
   * A stand-in that throws on any property read.
   * @param name What the stand-in replaces, for the failure message.
   * @returns The stand-in.
   */
  static of<T>(name: string): T {
    return new Proxy(
      {},
      {
        get: () => {
          throw new Error(`${name} must not be reached`);
        },
      },
    ) as T;
  }
}

/** Source and target shards fixed by the test. */
class FixedMoveShards extends TenantMoveShards {
  constructor() {
    super(
      Unreachable.of<ShardRouter>('router'),
      Unreachable.of<DirectoryStore>('directory'),
      Unreachable.of<TenantMoveTargets>('targets'),
    );
  }

  override async source(): Promise<ShardLocation> {
    return { logicalShard: 'shard-a', instance: 'primary-1' };
  }

  override async target(): Promise<ShardLocation> {
    return { logicalShard: 'shard-b', instance: 'primary-1' };
  }
}

/** Gate that another move already holds. */
class HeldWriteGate extends TenantWriteGate {
  readonly closes: string[] = [];

  override async isClosed(): Promise<boolean> {
    return true;
  }

  override async close(_tenantId: string, moveId: string): Promise<boolean> {
    this.closes.push(moveId);
    return false;
  }

  override async open(): Promise<void> {}
}

describe('TenantMoves', () => {
  it('refuses to finalize a move whose write gate another move holds, before it raises the fence', async () => {
    const gate = new HeldWriteGate();
    const moves = new TenantMoves(
      new FixedMoveShards(),
      Unreachable.of<TenantDataTransfer>('transfer'),
      gate,
      Unreachable.of<TenantMoveFence>('fence'),
      Unreachable.of<PlacementTransition>('transition'),
      Unreachable.of<ShardLister>('lister'),
      Unreachable.of<TenantMoveActivity>('activity'),
    );

    await expect(moves.finalize(MOVE)).rejects.toMatchObject({
      code: TenantMoveErrorCode.MoveInProgress,
    });
    expect(gate.closes).toEqual([MOVE.moveId]);
  });
});
