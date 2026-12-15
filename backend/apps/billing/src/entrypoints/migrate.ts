import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { billingService } from '../billing.service.ts';

process.exitCode = await new ServiceMigrator().command(
  billingService,
  process.argv.slice(2),
  { env: process.env },
);
