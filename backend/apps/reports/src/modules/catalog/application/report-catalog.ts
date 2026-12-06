import { Injectable } from '@nestjs/common';
import { ReportsErrorCode, type ReportType } from '@contracts/reports';
import { ReportsError } from '../../../shared/errors/reports.error.ts';
import { InvoicesSummaryReport } from './invoices-summary.report.ts';
import { NotificationsDeliveryReport } from './notifications-delivery.report.ts';
import { TasksActivityReport } from './tasks-activity.report.ts';
import { TasksByStatusReport } from './tasks-by-status.report.ts';
import type { ReportDefinition } from './report-definition.ts';
import { ReportDefinitionRegistry } from './report-definition-registry.ts';

/** The template's four reports. A new report is one more class in this constructor. */
@Injectable()
export class ReportCatalog extends ReportDefinitionRegistry {
  private readonly definitions: readonly ReportDefinition[];

  constructor(
    byStatus: TasksByStatusReport,
    activity: TasksActivityReport,
    invoices: InvoicesSummaryReport,
    deliveries: NotificationsDeliveryReport,
  ) {
    super();
    this.definitions = [byStatus, activity, invoices, deliveries];
  }

  override get(type: ReportType): ReportDefinition {
    const definition = this.definitions.find((d) => d.type === type);
    if (definition === undefined) {
      throw new ReportsError(ReportsErrorCode.TypeUnknown, { type });
    }
    return definition;
  }

  override all(): readonly ReportDefinition[] {
    return this.definitions;
  }
}
