import type { ShardMoveReport } from '../../../../shards/move/shard-move-report.ts';
import type { ShardMoveRequest } from '../../../../shards/move/shard-move-request.ts';
import type { ShardMover } from '../../../../shards/move/shard-mover.ts';

/** Records the moves and aborts it is asked for and answers each with an empty report. */
export class FakeShardMover implements Pick<ShardMover, 'move' | 'abort'> {
  readonly calls: Array<{
    method: 'move' | 'abort';
    request: ShardMoveRequest;
  }> = [];
  /** Closes of the target pool the migrator asked for. */
  closedSides = 0;

  /**
   * Records a move.
   * @param request Shard and target.
   * @returns A report of a switched move.
   */
  async move(request: ShardMoveRequest): Promise<ShardMoveReport> {
    this.calls.push({ method: 'move', request });
    return FakeShardMover.report(request, true);
  }

  /**
   * Records an abort.
   * @param request Shard and target.
   * @returns A report of a move that did not switch.
   */
  async abort(request: ShardMoveRequest): Promise<ShardMoveReport> {
    this.calls.push({ method: 'abort', request });
    return FakeShardMover.report(request, false);
  }

  /** Counts a close of the target pool. */
  async close(): Promise<void> {
    this.closedSides += 1;
  }

  private static report(
    request: ShardMoveRequest,
    moved: boolean,
  ): ShardMoveReport {
    return {
      logicalShard: request.logicalShard,
      from: 'main',
      to: request.target,
      moved,
      tables: [],
    };
  }
}
