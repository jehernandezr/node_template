import type { INestApplicationContext, OnModuleDestroy } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DirectoryShardLister } from '@platform/adapters-postgres';
import {
  ShardedMigrationRunner,
  type ShardLister,
} from '@platform/persistence';
import { ShardRegistrar } from '../../../../shards/shard-registrar.ts';
import type { FakeMigrationRunner } from './fake-migration-runner.ts';

/** Counts the closes of the context that holds it. */
class CloseCounter implements OnModuleDestroy {
  count = 0;

  /** Counts one close. */
  onModuleDestroy(): void {
    this.count += 1;
  }
}

/** Builds a real migration context that holds the runner, the shard lister and the shard registrar, and counts its closes. */
export class RecordingMigrationContext {
  private readonly closes = new CloseCounter();

  constructor(
    private readonly runner: FakeMigrationRunner,
    private readonly lister: ShardLister,
    private readonly registrar: ShardRegistrar,
  ) {}

  /** @returns How many times the context was closed. */
  get closeCount(): number {
    return this.closes.count;
  }

  /**
   * A new context with the three providers `ServiceMigrator` resolves.
   * @returns The context.
   */
  async create(): Promise<INestApplicationContext> {
    return Test.createTestingModule({
      providers: [
        { provide: ShardedMigrationRunner, useValue: this.runner },
        { provide: DirectoryShardLister, useValue: this.lister },
        { provide: ShardRegistrar, useValue: this.registrar },
        { provide: CloseCounter, useValue: this.closes },
      ],
    }).compile();
  }
}
