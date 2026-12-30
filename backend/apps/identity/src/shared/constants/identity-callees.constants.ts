import { agreementsContract } from '@contracts/agreements';
import { webhooksContract } from '@contracts/webhooks';
import { billingContract } from '@contracts/billing';
import { filesContract } from '@contracts/files';
import { notificationsContract } from '@contracts/notifications';
import { reportsContract } from '@contracts/reports';
import { sagasContract } from '@contracts/sagas';
import { tasksContract } from '@contracts/tasks';

/**
 * Services identity calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of identity in `topology.json`.
 */
export const IDENTITY_CALLEES: readonly string[] = [
  billingContract.service,
  notificationsContract.service,
  tasksContract.service,
  reportsContract.service,
  sagasContract.service,
  filesContract.service,
  agreementsContract.service,
  webhooksContract.service,
];
