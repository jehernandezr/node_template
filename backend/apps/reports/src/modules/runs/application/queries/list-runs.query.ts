import { IdCursor } from '@platform/criteria';
import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import type { ListReportRunsRequest, ReportRunPage } from '@contracts/reports';
import { ReportsDefaults } from '../../../../shared/constants/reports-defaults.constants.js';
import { ReportRunRepository } from '../../domain/ports/report-run.repository.js';
import { RunViews } from '../run-views.js';

/** The runs of a tenant, newest first, by pages. */
@Injectable()
export class ListRunsQuery {
  constructor(
    private readonly runs: ReportRunRepository,
    private readonly shard: ShardScopes,
    private readonly cursors: IdCursor,
  ) {}

  /**
   * Lists the tenant runs, newest first.
   * @param tenantId Tenant whose runs are listed.
   * @param request Cursor and page size.
   * @returns One page of runs.
   */
  execute(
    tenantId: string,
    request: ListReportRunsRequest,
  ): Promise<ReportRunPage> {
    const limit = request.limit ?? ReportsDefaults.pageSize;
    return this.shard.inTenantShard(tenantId, async () => {
      const page = await this.runs.page({
        type: request.type,
        status: request.status,
        afterId: this.cursors.idOf(request.after),
        limit: limit + 1,
      });
      const items = page.slice(0, limit).map((run) => run.snapshot());
      const last = items.at(-1);
      return {
        items: items.map((state) => RunViews.summary(state)),
        nextCursor:
          page.length > limit && last !== undefined
            ? this.cursors.after(last.id)
            : null,
      };
    });
  }
}
