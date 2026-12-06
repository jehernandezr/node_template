import { Injectable } from '@nestjs/common';
import { FinanceProjection } from '../ports/finance-projection.ts';
import type {
  ActivityPoint,
  DeliveryPoint,
  InvoicePoint,
  StatusCount,
} from '../domain/projection-points.ts';
import type { BucketedRange, ReportRange } from '../domain/report-range.ts';
import { TaskProjection } from '../ports/task-projection.ts';
import { ProjectionsFacade } from './projections.facade.ts';

/** Gives the report definitions the task, invoice and delivery figures of a tenant, read from the projections of its shard. */
@Injectable()
export class LocalProjectionsFacade extends ProjectionsFacade {
  constructor(
    private readonly tasks: TaskProjection,
    private readonly finance: FinanceProjection,
  ) {
    super();
  }

  override taskStatusCounts(
    range: ReportRange,
  ): Promise<readonly StatusCount[]> {
    return this.tasks.statusCounts(range);
  }

  override taskActivity(
    range: BucketedRange,
  ): Promise<readonly ActivityPoint[]> {
    return this.tasks.activity(range);
  }

  override invoiceSummary(
    range: BucketedRange,
  ): Promise<readonly InvoicePoint[]> {
    return this.finance.invoices(range);
  }

  override deliverySummary(
    range: BucketedRange,
  ): Promise<readonly DeliveryPoint[]> {
    return this.finance.deliveries(range);
  }
}
