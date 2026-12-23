import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';

/**
 * Services billing calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of billing in `topology.json`.
 */
export const BILLING_CALLEES: readonly string[] = [
  filesContract.service,
  identityContract.service,
];
