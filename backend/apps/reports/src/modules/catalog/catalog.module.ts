import { Module } from '@nestjs/common';
import { InvoicesSummaryReport } from './application/invoices-summary.report.ts';
import { NotificationsDeliveryReport } from './application/notifications-delivery.report.ts';
import { TasksActivityReport } from './application/tasks-activity.report.ts';
import { TasksByStatusReport } from './application/tasks-by-status.report.ts';
import { ReportCatalog } from './application/report-catalog.ts';
import { ReportDefinitionRegistry } from './application/report-definition-registry.ts';
import { CatalogController } from './handlers/catalog.controller.ts';
import { ProjectionsModule } from '../projections/projections.module.ts';

/** The report types and their public catalog. */
@Module({
  imports: [ProjectionsModule],
  controllers: [CatalogController],
  providers: [
    TasksByStatusReport,
    TasksActivityReport,
    InvoicesSummaryReport,
    NotificationsDeliveryReport,
    { provide: ReportDefinitionRegistry, useClass: ReportCatalog },
  ],
  exports: [ReportDefinitionRegistry],
})
export class CatalogModule {}
