import { Injectable } from '@nestjs/common';
import { FinanceProjection } from '../domain/ports/finance-projection.js';
import type {
  ActivityPoint,
  DeliveryPoint,
  InvoicePoint,
  StatusCount,
} from '../domain/projection-points.js';
import type { BucketedRange, ReportRange } from '../domain/report-range.js';
import { TaskProjection } from '../domain/ports/task-projection.js';
import { ProjectionsFacade } from './projections.facade.js';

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
