import type { INestApplicationContext, OnModuleDestroy } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DirectoryShardLister } from '@platform/adapters-postgres';
import {
  ShardedMigrationRunner,
  type ShardLister,
} from '@platform/persistence';
import { PooledShardMoveSides } from '../../../../shards/move/pooled-shard-move-sides.ts';
import { ShardMover } from '../../../../shards/move/shard-mover.ts';
import { ShardRegistrar } from '../../../../shards/shard-registrar.ts';
import type { FakeMigrationRunner } from './fake-migration-runner.ts';
import { FakeShardMover } from './fake-shard-mover.ts';

/** Counts the closes of the context that holds it. */
class CloseCounter implements OnModuleDestroy {
  count = 0;

  /** Counts one close. */
  onModuleDestroy(): void {
    this.count += 1;
  }
}

/**
 * Builds a real migration context that holds the runner, the shard lister, the shard registrar and the shard mover,
 * and counts its closes.
 */
export class RecordingMigrationContext {
  private readonly closes = new CloseCounter();

  constructor(
    private readonly runner: FakeMigrationRunner,
    private readonly lister: ShardLister,
    private readonly registrar: ShardRegistrar,
    readonly mover = new FakeShardMover(),
  ) {}

  /** @returns How many times the context was closed. */
  get closeCount(): number {
    return this.closes.count;
  }

  /**
   * A new context with the providers `ServiceMigrator` resolves.
   * @returns The context.
   */
  async create(): Promise<INestApplicationContext> {
    return Test.createTestingModule({
      providers: [
        { provide: ShardedMigrationRunner, useValue: this.runner },
        { provide: DirectoryShardLister, useValue: this.lister },
        { provide: ShardRegistrar, useValue: this.registrar },
        { provide: ShardMover, useValue: this.mover },
        { provide: PooledShardMoveSides, useValue: this.mover },
        { provide: CloseCounter, useValue: this.closes },
      ],
    }).compile();
  }
}
