import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { backofficeApiService } from '../backoffice-api.service.ts';

process.exitCode = await new ServiceMigrator().command(
  backofficeApiService,
  process.argv.slice(2),
  { env: process.env },
);
