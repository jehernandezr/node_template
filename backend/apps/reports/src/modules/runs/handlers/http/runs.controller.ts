import { ActingMember } from '@platform/auth';
import type { Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import {
  CreateRunRoute,
  DownloadRunRoute,
  GetRunRoute,
  ListRunsRoute,
  type CreateReportRunRequest,
  type DownloadReportRunRequest,
  type GetReportRunRequest,
  type ListReportRunsRequest,
  type ReportDownload,
  type ReportRunCreated,
  type ReportRunDetail,
  type ReportRunPage,
} from '@contracts/reports';
import { ReportsResource } from '../../../../shared/enums/reports-resource.enum.js';
import { CreateRunUseCase } from '../../application/use-cases/create-run.use-case.js';
import { DownloadRunQuery } from '../../application/queries/download-run.query.js';
import { GetRunQuery } from '../../application/queries/get-run.query.js';
import { ListRunsQuery } from '../../application/queries/list-runs.query.js';

/** HTTP routes of the report runs of the actor's tenant. */
@Resource(ReportsResource.Runs)
export class RunsController {
  constructor(
    private readonly createRun: CreateRunUseCase,
    private readonly listRuns: ListRunsQuery,
    private readonly getRun: GetRunQuery,
    private readonly downloadRun: DownloadRunQuery,
  ) {}

  /**
   * Queues a report run.
   * @param input Type, format and parameters.
   * @param actor Signed-in actor.
   * @returns The queued run.
   */
  @Endpoint(CreateRunRoute)
  create(
    @Input() input: CreateReportRunRequest,
    @CurrentActor() actor: Actor | undefined,
  ): Promise<ReportRunCreated> {
    return this.createRun.execute(ActingMember.of(actor), input);
  }

  /**
   * Lists the runs of the actor's tenant.
   * @param input Cursor and page size.
   * @returns One page of runs.
   */
  @Endpoint(ListRunsRoute)
  list(@Input() input: ListReportRunsRequest): Promise<ReportRunPage> {
    return this.listRuns.execute(input);
  }

  /**
   * Reads one run.
   * @param input Run id.
   * @returns The run detail.
   */
  @Endpoint(GetRunRoute)
  get(@Input() input: GetReportRunRequest): Promise<ReportRunDetail> {
    return this.getRun.execute(input.runId);
  }

  /**
   * Downloads the file of a ready run.
   * @param input Run id.
   * @returns The file.
   */
  @Endpoint(DownloadRunRoute)
  download(@Input() input: DownloadReportRunRequest): Promise<ReportDownload> {
    return this.downloadRun.execute(input.runId);
  }
}
