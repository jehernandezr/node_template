import { IdentityErrorCode } from '@contracts/identity';
import { runServiceContractConformance } from '@contracts/platform/test-utils';
import { reportsContract } from '../contract.ts';
import {
  ReportsCommand,
  ReportsErrorCode,
  ReportsEvent,
  ReportsRoute,
  ReportsRpc,
} from '../enums/identifiers.enum.ts';
import { reportsErrorCatalog } from '../errors/reports-error-catalog.ts';

runServiceContractConformance('reportsContract', {
  contract: reportsContract,
  routes: Object.values(ReportsRoute),
  rpcs: Object.values(ReportsRpc),
  events: Object.values(ReportsEvent),
  commands: Object.values(ReportsCommand),
  errorCodes: Object.values(ReportsErrorCode),
  errorCatalog: reportsErrorCatalog,
  foreignErrorCodes: [...Object.values(IdentityErrorCode)],
});
