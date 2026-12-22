import type { Clock } from '@platform/kernel';
import type {
  DatabaseTokenProvider,
  ShardLocation,
} from '@platform/persistence';
import type { DirectoryStore, ShardInstanceRegistry } from '@platform/sharding';
import type { DataSource } from 'typeorm';
import { ServiceErrorCode } from '../../errors/service-error-code.enum.ts';
import { ShardMoveError } from '../../errors/shard-move.error.ts';
import type { ShardMoveOptions } from './shard-move-options.ts';
import type { ShardMoveReport } from './shard-move-report.ts';
import type { ShardMoveRequest } from './shard-move-request.ts';
import type { ShardMoveSides } from './shard-move-sides.ts';
import { ShardReplication } from './shard-replication.ts';

/**
 * Moves a whole logical shard to another physical instance (`MoveShard`): the target copy follows the source by
 * logical replication while the source keeps serving; once it caught up, the source freezes as a read-only
 * database, the target receives the last change and the sequences, every table is counted on both copies, and the
 * directory points the shard at the target with a compare-and-set.
 *
 * Writes fail while the source is frozen, for the seconds the last changes take. A process that still routes to the
 * source after the switch meets the read-only database, forgets the shard's instance and is told to retry, so it
 * reaches the target without waiting for its cache to expire. The source copy stays frozen until the operator
 * drops it. A move that fails before the switch stops the copy and opens the source again.
 */
export class ShardMover {
  constructor(
    private readonly directory: DirectoryStore,
    private readonly registry: ShardInstanceRegistry,
    private readonly sides: ShardMoveSides,
    private readonly tokens: DatabaseTokenProvider,
    private readonly clock: Clock,
    private readonly options: ShardMoveOptions,
  ) {}

  /**
   * Moves the shard; repeating it after a success changes nothing.
   * @param request Shard and the instance it goes to.
   * @returns What was moved.
   * @throws ShardMoveError `ShardMoveUnknownShard` if the directory does not know the shard; `ShardMoveNotMovable` if a table has no
   * primary key or the directory moved the shard meanwhile; `ShardMoveMismatch` if the copies differ;
   * `ShardMoveTimeout` if the copy does not catch up in time.
   */
  async move(request: ShardMoveRequest): Promise<ShardMoveReport> {
    const from = await this.currentInstance(request.logicalShard);
    if (from === request.target) {
      return {
        logicalShard: request.logicalShard,
        from,
        to: request.target,
        moved: false,
        tables: [],
      };
    }
    const { source, target, replication } = await this.open(request, from);
    const tables = await replication.tables(source);
    try {
      await replication.start(source, target, tables);
      await replication.awaitCaughtUp(source, target, tables);
      await replication.freeze(source);
      await replication.drain(source, target);
      const counted = await replication.verify(source, target, tables);
      await replication.stop(source, target);
      const switched = await this.registry.relocate(
        request.logicalShard,
        from,
        request.target,
      );
      if (!switched) {
        throw new ShardMoveError(
          ServiceErrorCode.ShardMoveNotMovable,
          'The directory moved the shard during the copy',
          { logicalShard: request.logicalShard },
        );
      }
      return {
        logicalShard: request.logicalShard,
        from,
        to: request.target,
        moved: true,
        tables: counted,
      };
    } catch (error) {
      await this.giveUp(replication, source, target);
      throw error;
    }
  }

  /**
   * Stops a move that did not switch: drops the copy's replication and opens the source to writes again.
   * @param request Shard and the instance it was going to.
   * @returns The shard, still on its source: nothing moved.
   * @throws ShardMoveError `ShardMoveUnknownShard` if the directory does not know the shard; `ShardMoveNotMovable` if the shard
   * already switched to the target.
   */
  async abort(request: ShardMoveRequest): Promise<ShardMoveReport> {
    const from = await this.currentInstance(request.logicalShard);
    if (from === request.target) {
      throw new ShardMoveError(
        ServiceErrorCode.ShardMoveNotMovable,
        'The shard already switched to the target',
        { logicalShard: request.logicalShard },
      );
    }
    const { source, target, replication } = await this.open(request, from);
    await replication.stop(source, target);
    await replication.thaw(source);
    return {
      logicalShard: request.logicalShard,
      from,
      to: request.target,
      moved: false,
      tables: [],
    };
  }

  /** The original failure is what the operator needs: cleaning up is best effort. */
  private async giveUp(
    replication: ShardReplication,
    source: DataSource,
    target: DataSource,
  ): Promise<void> {
    await replication.stop(source, target).catch(() => undefined);
    await replication.thaw(source).catch(() => undefined);
  }

  private async open(
    request: ShardMoveRequest,
    from: string,
  ): Promise<{
    source: DataSource;
    target: DataSource;
    replication: ShardReplication;
  }> {
    const location = (instance: string): ShardLocation => ({
      logicalShard: request.logicalShard,
      instance,
    });
    return {
      source: await this.sides.source(location(from)),
      target: await this.sides.target(location(request.target)),
      replication: new ShardReplication(
        request.logicalShard,
        this.tokens,
        this.clock,
        this.options,
      ),
    };
  }

  /** @throws ShardMoveError `ShardMoveUnknownShard` if the directory does not know the shard. */
  private async currentInstance(logicalShard: string): Promise<string> {
    const instance = await this.directory.getInstance(logicalShard);
    if (instance === null) {
      throw new ShardMoveError(
        ServiceErrorCode.ShardMoveUnknownShard,
        'The directory does not know the shard',
        { logicalShard },
      );
    }
    return instance;
  }
}
