import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';
import { tasksContract } from '@contracts/tasks';

/**
 * Services reports calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of reports in `topology.json`.
 */
export const REPORTS_CALLEES: readonly string[] = [
  identityContract.service,
  tasksContract.service,
  billingContract.service,
];
