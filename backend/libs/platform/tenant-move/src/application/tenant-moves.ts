import type {
  TenantDirectoryAck,
  TenantErasure,
  TenantMoveAck,
  TenantMoveProgress,
  TenantMoveRef,
  TenantMoveReturn,
  TenantMoveVerification,
} from '@contracts/platform';
import type { ShardLister, ShardLocation } from '@platform/persistence';
import {
  TenantStatus,
  type PlacementTransition,
  type TenantWriteGate,
} from '@platform/sharding';
import { TenantMoveErrorCode } from '../errors/tenant-move-error-code.enum.ts';
import { TenantMoveError } from '../errors/tenant-move.error.ts';
import type { TenantDataTransfer } from '../transfer/tenant-data-transfer.ts';
import type { TenantTransfer } from '../transfer/tenant-transfer.ts';
import type { TenantMoveFence } from './tenant-move-fence.ts';
import type { TenantMoveListener } from './tenant-move-listener.ts';
import type { TenantMoveShards } from './tenant-move-shards.ts';

/**
 * The steps of a move in a service, in the order the `MoveTenant` saga calls them:
 * - `sync` copies while writes continue, until it catches up with the source;
 * - `finalize` closes the gate, raises the source shard fence (which waits for writes that already
 *   got in), copies the last round and verifies;
 * - `point` readies the copy (region and fences) and points the directory to the target while the gate stays closed;
 *   `unpoint`, its compensation, points the directory back to the source, which is safe because nothing was written to
 *   the target;
 * - `reopen`, forward-only, opens the gate on the target;
 * - `abort` discards the copy and opens the gate, and `cleanup`, after the grace period, deletes the source and lowers its fence;
 * - `erase`, outside any move, deletes the tenant from the service when its company closes for good.
 *
 * The source fence stays raised until `cleanup`: a process with the old placement cached cannot write
 * there in the meantime. A tenant with half-finished sagas on the source is not frozen: `sync` waits for them to finish and, if one
 * appears right before the fence, `finalize` fails and the move saga compensates.
 */
export class TenantMoves {
  constructor(
    private readonly shards: TenantMoveShards,
    private readonly transfer: TenantDataTransfer,
    private readonly gate: TenantWriteGate,
    private readonly fence: TenantMoveFence,
    private readonly transition: PlacementTransition,
    private readonly lister: ShardLister,
    private readonly listener?: TenantMoveListener,
  ) {}

  /**
   * Where the tenant lives now in this service: the group and region a move points it back to when it is undone.
   * @param tenantId Tenant.
   * @returns The group and region, or `null` if the tenant is not placed in one configured group.
   */
  originOf(
    tenantId: string,
  ): Promise<{ readonly group: string; readonly region: string } | null> {
    return this.shards.originOf(tenantId);
  }

  /**
   * Runs one copy round while the tenant keeps writing.
   * @param move Tenant and move.
   * @returns The progress of the round.
   * @throws TenantMoveError `RoundPending` while the copy has not caught up with the source.
   */
  async sync(move: TenantMoveRef): Promise<TenantMoveProgress> {
    const transfer = await this.transferOf(move);
    await this.listener?.copying(move);
    const progress = await this.transfer.sync(transfer);
    if (!progress.caughtUp) {
      throw new TenantMoveError(
        TenantMoveErrorCode.RoundPending,
        'The copy has not caught up with the source yet',
        { tables: progress.tables.length },
      );
    }
    return progress;
  }

  /**
   * Raises the fence, waits for in-flight work and verifies the copy.
   * @param move Tenant and move.
   * @returns The verification.
   * @throws TenantMoveError `MoveInProgress` if another move of the tenant holds its write gate.
   * @throws TenantMoveError `VerificationFailed` if the target did not end up equal to the source.
   */
  async finalize(move: TenantMoveRef): Promise<TenantMoveVerification> {
    const transfer = await this.transferOf(move);
    if (!(await this.gate.close(move.tenantId, move.moveId))) {
      throw new TenantMoveError(
        TenantMoveErrorCode.MoveInProgress,
        'Another move of the tenant holds its write gate',
        { tenantId: move.tenantId },
      );
    }
    await this.fence.raise(transfer.source, move.tenantId, move.moveId);
    const verification = await this.transfer.verify(transfer);
    if (!verification.verified) {
      throw new TenantMoveError(
        TenantMoveErrorCode.VerificationFailed,
        'The target does not match the frozen source',
        {
          tables: verification.tables
            .filter((check) => check.sourceChecksum !== check.targetChecksum)
            .map((check) => check.table),
        },
      );
    }
    await this.listener?.copying(move);
    return verification;
  }

  /**
   * Lowers the fence and opens the gate before discarding the copy: the tenant writes to the source again while
   * the target, which no one reads, is purged.
   * @param move Tenant and move.
   * @returns The acknowledgment.
   */
  async abort(move: TenantMoveRef): Promise<TenantMoveAck> {
    const transfer = await this.transferOf(move);
    await this.fence.lower(transfer.source, move.tenantId, move.moveId);
    await this.gate.open(move.tenantId, move.moveId);
    await this.transfer.abort(transfer);
    await this.listener?.aborted(move);
    return { moveId: move.moveId };
  }

  /**
   * Points the service to the target while the gate stays closed: records the target region in the copy, lowers the
   * fence a previous move may have left on the target (the tenant returns to a shard it left), marks the source fence
   * as switched and points the directory to the target. Everything is idempotent because the saga repeats the step.
   * @param move Tenant and move.
   * @returns The acknowledgment.
   */
  async point(move: TenantMoveRef): Promise<TenantMoveAck> {
    const target = this.shards.targetOf(move);
    const targetSource = await this.shards.target(move);
    await this.transfer.assignRegion(
      move.tenantId,
      targetSource,
      target.region,
    );
    await this.fence.lowerAny(targetSource, move.tenantId);
    for (const shard of await this.fencedSources(move)) {
      await this.fence.markSwitched(shard, move.tenantId, move.moveId);
    }
    await this.placeOn(move.tenantId, target.region, target.shard);
    return { moveId: move.moveId };
  }

  /**
   * Undoes `point`: the directory points to the source again and its fence is no longer marked as switched, so `abort`
   * can lower it and reopen the source. The gate is still closed, so nothing was written to the target.
   * @param move Tenant, move and where the tenant lived before it.
   * @returns The acknowledgment.
   */
  async unpoint(move: TenantMoveReturn): Promise<TenantMoveAck> {
    const source = this.shards.targetOf({
      ...move,
      targetGroup: move.sourceGroup,
      targetRegion: move.sourceRegion,
    });
    await this.placeOn(move.tenantId, source.region, source.shard);
    for (const shard of await this.fencedSources(move)) {
      await this.fence.unmarkSwitched(shard, move.tenantId, move.moveId);
    }
    return { moveId: move.moveId };
  }

  /**
   * Opens the gate on the target once the service points to it. Forward-only: the saga repeats it until it completes.
   * @param move Tenant and move.
   * @returns The acknowledgment.
   */
  async reopen(move: TenantMoveRef): Promise<TenantMoveAck> {
    await this.gate.open(move.tenantId, move.moveId);
    await this.listener?.switched(move);
    return { moveId: move.moveId };
  }

  /**
   * Deletes the tenant data on each shard where this move left its fence, and then lowers the fence. First
   * it checks in the service directory that the tenant no longer lives on any of those shards: if this
   * service's `switch` did not run, the fence is the only thing stopping its writes and the source data is still live.
   * It also does not clean up while another move of the tenant has its fence raised without pivoting: that move may return
   * to one of these shards, which between its `finalize` and its `switch` already holds the good copy.
   * @param move Tenant and move.
   * @returns The acknowledgment.
   * @throws TenantMoveError `NotSwitched` if the service directory still routes the tenant to one of those shards.
   * @throws TenantMoveError `MoveInProgress` if another move of the tenant is between `finalize` and `switch`.
   */
  async cleanup(move: TenantMoveRef): Promise<TenantMoveAck> {
    const fenced = await this.fencedSources(move);
    if (fenced.length === 0) {
      return { moveId: move.moveId };
    }
    const placement = await this.shards.placementOf(move.tenantId);
    const live = fenced
      .map(({ logicalShard }) => logicalShard)
      .filter((shard) => placement?.shardGroup.includes(shard) === true);
    if (live.length > 0) {
      throw new TenantMoveError(
        TenantMoveErrorCode.NotSwitched,
        'The service still routes the tenant to the shard to clean',
        { tenantId: move.tenantId, shards: live },
      );
    }
    await this.assertNoMoveInFlight(move);
    for (const shard of fenced) {
      await this.transfer.cleanup(move.tenantId, shard);
    }
    await this.listener?.cleanedUp(move);
    for (const shard of fenced) {
      await this.fence.lower(shard, move.tenantId, move.moveId);
    }
    return { moveId: move.moveId };
  }

  /**
   * Deletes every row of the tenant in this service and then its directory entry. It closes the gate and raises its
   * fence on every shard, so no write gets in, lets the listener delete what lives outside the shards, deletes the
   * tenant on every shard, including what a finished move left behind, opens the gate and deletes the placement; the fences go last. When the placement is already gone only the fences
   * are lowered, so the saga can repeat it after a failure at any point.
   * @param erasure Tenant and erasure.
   * @returns The acknowledgment.
   * @throws TenantMoveError `MoveInProgress` if a move of the tenant holds its gate or has not switched yet.
   * @throws TenantMoveError `RoundPending` if a shard did not finish within the budget; the next call continues.
   */
  async erase(erasure: TenantErasure): Promise<TenantDirectoryAck> {
    const { tenantId, erasureId } = erasure;
    const shards = await this.lister.list();
    if ((await this.shards.placementOf(tenantId)) !== null) {
      if (!(await this.gate.close(tenantId, erasureId))) {
        throw new TenantMoveError(
          TenantMoveErrorCode.MoveInProgress,
          'A move of the tenant holds its write gate',
          { tenantId },
        );
      }
      await this.assertNoMoveInFlight({ tenantId, moveId: erasureId });
      for (const shard of shards) {
        await this.fence.raise(shard, tenantId, erasureId);
      }
      await this.listener?.erasing(erasure);
      for (const shard of shards) {
        await this.transfer.cleanup(tenantId, shard);
      }
      await this.gate.open(tenantId, erasureId);
      await this.transition.remove(tenantId);
    }
    for (const shard of shards) {
      await this.fence.lower(shard, tenantId, erasureId);
    }
    return { tenantId };
  }

  /** @throws TenantMoveError `MoveInProgress` if on any shard another move of the tenant has its fence unpivoted. */
  private async assertNoMoveInFlight(
    move: Pick<TenantMoveRef, 'tenantId' | 'moveId'>,
  ): Promise<void> {
    for (const location of await this.lister.list()) {
      const inFlight = await this.fence.unswitchedBy(location, move.tenantId);
      if (inFlight !== null && inFlight !== move.moveId) {
        throw new TenantMoveError(
          TenantMoveErrorCode.MoveInProgress,
          'Another move of the tenant has not switched yet',
          { tenantId: move.tenantId, inFlight },
        );
      }
    }
  }

  /** The shards, except the target, where the tenant fence is this move's fence. */
  private async fencedSources(move: TenantMoveRef): Promise<ShardLocation[]> {
    const target = this.shards.targetOf(move);
    const fenced: ShardLocation[] = [];
    for (const location of await this.lister.list()) {
      if (location.logicalShard === target.shard) {
        continue;
      }
      if (
        (await this.fence.raisedBy(location, move.tenantId)) === move.moveId
      ) {
        fenced.push(location);
      }
    }
    return fenced;
  }

  /** Points the directory to one shard in a region, with the tenant active; nothing changes when it already does. */
  private async placeOn(
    tenantId: string,
    region: string,
    shard: string,
  ): Promise<void> {
    await this.transition.apply(tenantId, (current) => {
      const there =
        current.region === region &&
        current.shardGroup.length === 1 &&
        current.shardGroup[0] === shard;
      if (there && current.status === TenantStatus.Active) {
        return null;
      }
      return { region, shardGroup: [shard], status: TenantStatus.Active };
    });
  }

  private async transferOf(move: TenantMoveRef): Promise<TenantTransfer> {
    return {
      moveId: move.moveId,
      tenantId: move.tenantId,
      source: await this.shards.source(move),
      target: await this.shards.target(move),
    };
  }
}
