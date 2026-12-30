import { billingContract } from '@contracts/billing';
import { identityContract } from '@contracts/identity';

/**
 * Services tasks calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of tasks in `topology.json`.
 */
export const TASKS_CALLEES: readonly string[] = [
  identityContract.service,
  billingContract.service,
];
