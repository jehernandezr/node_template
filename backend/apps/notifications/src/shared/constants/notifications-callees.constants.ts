import { identityContract } from '@contracts/identity';

/**
 * Services notifications calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of notifications in `topology.json`.
 */
export const NOTIFICATIONS_CALLEES: readonly string[] = [
  identityContract.service,
];
