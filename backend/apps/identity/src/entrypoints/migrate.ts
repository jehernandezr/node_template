import './instrumentation.ts';
import { ServiceMigrator } from '@platform/service/nest';
import { identityService } from '../identity.service.ts';

process.exitCode = await new ServiceMigrator().command(
  identityService,
  process.argv.slice(2),
  { env: process.env },
);
