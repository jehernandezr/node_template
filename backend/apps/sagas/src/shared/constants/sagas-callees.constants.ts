import { agreementsContract } from '@contracts/agreements';
import { webhooksContract } from '@contracts/webhooks';
import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { tasksContract } from '@contracts/tasks';

/**
 * Services sagas calls over the internal API, every one a saga step reaches: `SignedInternalHttp` requires the URL of
 * each in `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of sagas in `topology.json`.
 */
export const SAGAS_CALLEES: readonly string[] = [
  identityContract.service,
  tasksContract.service,
  notificationsContract.service,
  reportsContract.service,
  billingContract.service,
  filesContract.service,
  agreementsContract.service,
  webhooksContract.service,
];
