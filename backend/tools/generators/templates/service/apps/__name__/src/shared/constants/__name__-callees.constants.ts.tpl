import { identityContract } from '@contracts/identity';

/**
 * Services __name__ calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of __name__ in `topology.json`.
 */
export const __NAME___CALLEES: readonly string[] = [identityContract.service];
