import { identityContract } from '@contracts/identity';

/**
 * Services webhooks calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of webhooks in `topology.json`.
 */
export const WEBHOOKS_CALLEES: readonly string[] = [identityContract.service];
