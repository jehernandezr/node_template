import { IdentityErrorCode } from '@contracts/identity';
import { runServiceContractConformance } from '@contracts/platform/test-utils';
import { billingContract } from '../contract.ts';
import {
  BillingCommand,
  BillingErrorCode,
  BillingEvent,
  BillingRoute,
  BillingRpc,
} from '../enums/identifiers.enum.ts';
import { billingErrorCatalog } from '../errors/billing-error-catalog.ts';

runServiceContractConformance('billingContract', {
  contract: billingContract,
  routes: Object.values(BillingRoute),
  rpcs: Object.values(BillingRpc),
  events: Object.values(BillingEvent),
  commands: Object.values(BillingCommand),
  errorCodes: Object.values(BillingErrorCode),
  errorCatalog: billingErrorCatalog,
  foreignErrorCodes: [...Object.values(IdentityErrorCode)],
});
