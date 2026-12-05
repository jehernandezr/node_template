import {
  ConfigLoader,
  ConfigRegistry,
  RegistryAppConfig,
} from '@platform/config';
import { ActingMember } from '@platform/auth';
import { CursorCodec, IdCursor } from '@platform/criteria';
import { TestActors } from '@platform/auth/test-utils';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import {
  InMemoryTransactionManager,
  RecordingMessageBus,
} from '@platform/messaging/test-utils';
import { UnroutedShardScopes } from '@platform/persistence/test-utils';
import { FailureClassifier } from '@platform/primitives';
import { ReportsSettings } from '../../../../reports.settings.js';
import { CreateRunUseCase } from '../../application/use-cases/create-run.use-case.js';
import { ExecuteRunUseCase } from '../../application/use-cases/execute-run.use-case.js';
import { DownloadRunQuery } from '../../application/queries/download-run.query.js';
import { GetRunQuery } from '../../application/queries/get-run.query.js';
import { ListRunsQuery } from '../../application/queries/list-runs.query.js';
import { ReportEntitlements } from '../../domain/ports/report-entitlements.js';
import { FixedDefinitions } from './fixed-definitions.js';
import { InMemoryResults } from './in-memory-results.js';
import { InMemoryRuns } from './in-memory-runs.js';
import { RecordingLogger } from './recording-logger.js';
import { ExpireRunsUseCase } from '../../application/use-cases/expire-runs.use-case.js';
import type { ReportRunMaintenance } from '../../domain/ports/report-run-maintenance.js';

/** Entitlements whose answer the test sets. */
export class SwitchableEntitlements extends ReportEntitlements {
  advanced = true;

  override async allowsAdvancedReports(): Promise<boolean> {
    return this.advanced;
  }
}

/** The run use cases of one tenant over doubles. */
export class RunsHarness {
  static readonly TENANT = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9a01';
  static readonly MAX_RESULT_BYTES = 2_048;

  readonly clock = new FixedClock(new Date('2026-11-20T10:00:00.000Z'));
  readonly runs = new InMemoryRuns();
  readonly results = new InMemoryResults();
  readonly definitions = new FixedDefinitions();
  readonly entitlements = new SwitchableEntitlements();
  readonly transactions = new InMemoryTransactionManager();
  readonly bus = new RecordingMessageBus(this.transactions);
  readonly member = ActingMember.of(TestActors.user(RunsHarness.TENANT));
  readonly logger = new RecordingLogger();
  private readonly shard = UnroutedShardScopes.create();
  private readonly ids = new SequentialIdGenerator();
  private readonly settings: ReportsSettings;

  constructor() {
    const registry = new ConfigRegistry();
    registry.setRoot({
      REPORTS_MAX_RESULT_BYTES: RunsHarness.MAX_RESULT_BYTES,
      REPORTS_RESULT_TTL_DAYS: 7,
    });
    this.settings = new ReportsSettings(
      new RegistryAppConfig(new ConfigLoader({}), registry),
    );
  }

  /** The use case that queues a run. */
  create(): CreateRunUseCase {
    return new CreateRunUseCase(
      this.runs,
      this.definitions,
      this.entitlements,
      this.bus,
      this.shard,
      this.transactions,
      this.ids,
      this.clock,
    );
  }

  /** The query that lists the tenant's runs. */
  listRuns(): ListRunsQuery {
    return new ListRunsQuery(
      this.runs,
      this.shard,
      new IdCursor(new CursorCodec()),
    );
  }

  /** The query that reads one run. */
  getRun(): GetRunQuery {
    return new GetRunQuery(this.runs, this.results, this.shard);
  }

  /** The query that reads the file of a ready run. */
  downloadRun(): DownloadRunQuery {
    return new DownloadRunQuery(
      this.runs,
      this.results,
      this.shard,
      this.clock,
    );
  }

  /** The use case that computes a queued run. */
  execute(): ExecuteRunUseCase {
    return new ExecuteRunUseCase(
      this.runs,
      this.results,
      this.definitions,
      this.bus,
      this.shard,
      this.transactions,
      this.clock,
      new FailureClassifier(),
      this.logger,
      this.settings,
    );
  }

  /**
   * The use case that expires results and fails stalled runs.
   * @param maintenance Where the use case finds the runs of every tenant.
   * @returns The use case, over this harness's runs and `ExecuteRunUseCase`.
   */
  expireRuns(maintenance: ReportRunMaintenance): ExpireRunsUseCase {
    return new ExpireRunsUseCase(
      maintenance,
      this.results,
      this.shard,
      this.execute(),
      this.clock,
      this.logger,
    );
  }
}
