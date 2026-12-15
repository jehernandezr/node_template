import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { reportsService } from '../reports.service.ts';

process.exitCode = await new ServiceMigrator().command(
  reportsService,
  process.argv.slice(2),
  { env: process.env },
);
