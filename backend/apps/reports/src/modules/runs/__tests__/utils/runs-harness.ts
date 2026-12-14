import {
  ConfigLoader,
  ConfigRegistry,
  RegistryAppConfig,
} from '@platform/config';
import { ActingMember } from '@platform/auth';
import { CursorCodec, IdCursor } from '@platform/criteria';
import { TestActors } from '@platform/auth/test-utils';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import { TenantTestContext } from '@platform/persistence/test-utils';
import { FailureClassifier } from '@platform/primitives';
import { ReportsSettings } from '../../../../reports.settings.ts';
import { CreateRunUseCase } from '../../application/create-run.use-case.ts';
import { ExecuteRunUseCase } from '../../application/execute-run.use-case.ts';
import { DownloadRunUseCase } from '../../application/download-run.use-case.ts';
import { GetRunUseCase } from '../../application/get-run.use-case.ts';
import { ListRunsUseCase } from '../../application/list-runs.use-case.ts';
import { ReportEntitlements } from '../../ports/report-entitlements.ts';
import { FixedDefinitions } from './fixed-definitions.ts';
import { InMemoryResults } from './in-memory-results.ts';
import { InMemoryRuns } from './in-memory-runs.ts';
import { ExpireRunsUseCase } from '../../application/expire-runs.use-case.ts';
import type { ReportRunMaintenance } from '../../ports/report-run-maintenance.ts';
import { RecordingLogger } from '@platform/observability/test-utils';

/** Entitlements whose answer the test sets. */
export class SwitchableEntitlements extends ReportEntitlements {
  advanced = true;

  override async allowsAdvancedReports(): Promise<boolean> {
    return this.advanced;
  }
}

/** The run use cases of one tenant over doubles. */
export class RunsHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = RunsHarness.ids.next().toString();
  static readonly MAX_RESULT_BYTES = 2_048;

  readonly clock = new FixedClock();
  readonly runs = new InMemoryRuns();
  readonly results = new InMemoryResults();
  readonly definitions = new FixedDefinitions();
  readonly entitlements = new SwitchableEntitlements();
  readonly transactions = new InMemoryTransactionManager();
  readonly bus = new RecordingMessageBus(this.transactions);
  readonly member = ActingMember.of(TestActors.user(RunsHarness.TENANT));
  readonly logger = new RecordingLogger();
  private readonly tenant = new TenantTestContext(this.logger);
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
      this.transactions,
      this.ids,
      this.clock,
    );
  }

  /** The query that lists the tenant's runs. */
  listRuns(): ListRunsUseCase {
    return new ListRunsUseCase(this.runs, new IdCursor(new CursorCodec()));
  }

  /** The query that reads one run. */
  getRun(): GetRunUseCase {
    return new GetRunUseCase(this.runs, this.results);
  }

  /** The query that reads the file of a ready run. */
  downloadRun(): DownloadRunUseCase {
    return new DownloadRunUseCase(this.runs, this.results, this.clock);
  }

  /** The use case that computes a queued run. */
  execute(): ExecuteRunUseCase {
    return new ExecuteRunUseCase(
      this.runs,
      this.results,
      this.definitions,
      this.bus,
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
      this.tenant.fanOut,
      this.execute(),
      this.clock,
    );
  }
}
