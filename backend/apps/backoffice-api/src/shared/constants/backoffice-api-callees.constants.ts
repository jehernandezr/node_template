import { agreementsContract } from '@contracts/agreements';
import { sagasContract } from '@contracts/sagas';
import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';

/**
 * Services backoffice-api calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of backoffice-api in `topology.json`.
 */
export const BACKOFFICE_API_CALLEES: readonly string[] = [
  identityContract.service,
  billingContract.service,
  notificationsContract.service,
  reportsContract.service,
  tasksContract.service,
  sagasContract.service,
  filesContract.service,
  agreementsContract.service,
];
