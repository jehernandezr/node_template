import { Module } from '@nestjs/common';
import { InvoicesSummaryReport } from './application/invoices-summary.report.js';
import { NotificationsDeliveryReport } from './application/notifications-delivery.report.js';
import { TasksActivityReport } from './application/tasks-activity.report.js';
import { TasksByStatusReport } from './application/tasks-by-status.report.js';
import { ReportCatalog } from './application/report-catalog.js';
import { ReportDefinitionRegistry } from './application/report-definition-registry.js';
import { CatalogController } from './handlers/http/catalog.controller.js';
import { ProjectionsModule } from '../projections/projections.module.js';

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
