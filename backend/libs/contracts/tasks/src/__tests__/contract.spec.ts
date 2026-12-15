import { BillingErrorCode } from '@contracts/billing';
import { IdentityErrorCode } from '@contracts/identity';
import { runServiceContractConformance } from '@contracts/platform/test-utils';
import { tasksContract } from '../contract.ts';
import {
  TasksErrorCode,
  TasksEvent,
  TasksRoute,
  TasksRpc,
} from '../enums/identifiers.enum.ts';
import { tasksErrorCatalog } from '../errors/tasks-error-catalog.ts';

runServiceContractConformance('tasksContract', {
  contract: tasksContract,
  routes: Object.values(TasksRoute),
  rpcs: Object.values(TasksRpc),
  events: Object.values(TasksEvent),
  commands: [],
  errorCodes: Object.values(TasksErrorCode),
  errorCatalog: tasksErrorCatalog,
  foreignErrorCodes: [
    ...Object.values(IdentityErrorCode),
    BillingErrorCode.QuotaExceeded,
  ],
});
