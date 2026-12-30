import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import type {
  TenantErasure,
  TenantMoveProgress,
  TenantMoveRef,
  TenantMoveVerification,
} from '@contracts/platform';
import { ShardLister, type ShardLocation } from '@platform/persistence';
import {
  TenantStatus,
  TenantWriteGate,
  type DirectoryStore,
  type DirectoryWriter,
  PlacementTransition,
  type ShardRouter,
  type TenantPlacement,
} from '@platform/sharding';
import { TenantMoveErrorCode } from '../../errors/tenant-move-error-code.enum.ts';
import type { TenantMoveTarget } from '../../targets/tenant-move-target.ts';
import type { TenantMoveTargets } from '../../targets/tenant-move-targets.ts';
import { TenantDataTransfer } from '../../transfer/tenant-data-transfer.ts';
import { TenantMoveFence } from '../tenant-move-fence.ts';
import { TenantMoveListener } from '../tenant-move-listener.ts';
import { TenantMoveShards } from '../tenant-move-shards.ts';
import { TenantMoves } from '../tenant-moves.ts';

const ids = new SequentialIdGenerator();

const MOVE: TenantMoveRef = {
  moveId: ids.next().toString(),
  tenantId: ids.next().toString(),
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

  override targetOf(): TenantMoveTarget {
    return {
      group: MOVE.targetGroup,
      region: MOVE.targetRegion,
      shard: 'shard-b',
    };
  }

  override async placementOf(): Promise<TenantPlacement | null> {
    return {
      tenantId: MOVE.tenantId,
      region: MOVE.targetRegion,
      shardGroup: ['shard-b'],
      status: TenantStatus.Active,
      version: 2,
      dedicated: false,
    };
  }
}

/** Every step of the move, in order, as the transfer, the fence, the gate and the listener see them. */
class MoveSteps {
  readonly seen: string[] = [];
  caughtUp = true;
  verified = true;

  readonly transfer = new (class extends TenantDataTransfer {
    constructor(private readonly steps: MoveSteps) {
      super();
    }

    override async sync(): Promise<TenantMoveProgress> {
      this.steps.seen.push('sync');
      return { tables: [], caughtUp: this.steps.caughtUp };
    }

    override async verify(): Promise<TenantMoveVerification> {
      this.steps.seen.push('verify');
      return { tables: [], verified: this.steps.verified };
    }

    override async abort(): Promise<void> {}

    override async cleanup(): Promise<void> {
      this.steps.seen.push('cleanup');
    }

    override async assignRegion(): Promise<void> {}
  })(this);

  readonly fence = new (class extends TenantMoveFence {
    constructor(private readonly steps: MoveSteps) {
      super();
    }

    override async raise(): Promise<void> {}
    override async markSwitched(): Promise<void> {}
    override async unmarkSwitched(): Promise<void> {}

    override async raisedBy(): Promise<string | null> {
      return MOVE.moveId;
    }

    override async unswitchedBy(): Promise<string | null> {
      return null;
    }

    override async lower(): Promise<void> {
      this.steps.seen.push('lower');
    }

    override async lowerAny(): Promise<void> {}
  })(this);

  readonly gate = new (class extends TenantWriteGate {
    override async isClosed(): Promise<boolean> {
      return false;
    }

    override async close(): Promise<boolean> {
      return true;
    }

    override async open(): Promise<void> {}
  })();

  readonly lister = new (class extends ShardLister {
    override async list(): Promise<ShardLocation[]> {
      return [
        { logicalShard: 'shard-a', instance: 'primary-1' },
        { logicalShard: 'shard-b', instance: 'primary-1' },
      ];
    }
  })();

  readonly listener = new (class extends TenantMoveListener {
    constructor(private readonly steps: MoveSteps) {
      super();
    }

    override async copying(move: TenantMoveRef): Promise<void> {
      this.steps.seen.push(`copying ${move.targetRegion}`);
    }

    override async cleanedUp(move: TenantMoveRef): Promise<void> {
      this.steps.seen.push(`cleaned up ${move.targetRegion}`);
    }

    override async erasing(erasure: TenantErasure): Promise<void> {
      this.steps.seen.push(`erasing ${erasure.tenantId}`);
    }

    override async switched(): Promise<void> {}
    override async aborted(): Promise<void> {}
  })(this);

  readonly transition = new (class extends PlacementTransition {
    constructor(private readonly steps: MoveSteps) {
      super(
        Unreachable.of<DirectoryWriter>('writer'),
        Unreachable.of<ShardRouter>('router'),
      );
    }

    override async remove(): Promise<void> {
      this.steps.seen.push('remove');
    }
  })(this);

  /**
   * The moves of one service over these steps.
   * @returns The moves.
   */
  moves(): TenantMoves {
    return new TenantMoves(
      new FixedMoveShards(),
      this.transfer,
      this.gate,
      this.fence,
      this.transition,
      this.lister,
      this.listener,
    );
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
    );

    await expect(moves.finalize(MOVE)).rejects.toMatchObject({
      code: TenantMoveErrorCode.MoveInProgress,
    });
    expect(gate.closes).toEqual([MOVE.moveId]);
  });

  describe('with a listener for the data outside the shards', () => {
    it('copies it before every sync round, also one that has not caught up', async () => {
      const steps = new MoveSteps();
      steps.caughtUp = false;

      await expect(steps.moves().sync(MOVE)).rejects.toMatchObject({
        code: TenantMoveErrorCode.RoundPending,
      });

      expect(steps.seen).toEqual(['copying us', 'sync']);
    });

    it('copies it once more after the frozen copy is verified, and not when it is not', async () => {
      const verified = new MoveSteps();
      const differs = new MoveSteps();
      differs.verified = false;

      await verified.moves().finalize(MOVE);
      await expect(differs.moves().finalize(MOVE)).rejects.toMatchObject({
        code: TenantMoveErrorCode.VerificationFailed,
      });

      expect(verified.seen).toEqual(['verify', 'copying us']);
      expect(differs.seen).toEqual(['verify']);
    });

    it('cleans it up after the source rows and before lowering the fences, so a failure is retried', async () => {
      const steps = new MoveSteps();

      await steps.moves().cleanup(MOVE);

      expect(steps.seen).toEqual(['cleanup', 'cleaned up us', 'lower']);
    });

    it('erases the data outside the shards before the rows of every shard, and the directory entry after them', async () => {
      const steps = new MoveSteps();

      await steps
        .moves()
        .erase({ erasureId: MOVE.moveId, tenantId: MOVE.tenantId });

      expect(steps.seen).toEqual([
        `erasing ${MOVE.tenantId}`,
        'cleanup',
        'cleanup',
        'remove',
        'lower',
        'lower',
      ]);
    });
  });
});
