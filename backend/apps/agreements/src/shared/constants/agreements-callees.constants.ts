import { filesContract } from '@contracts/files';
import { identityContract } from '@contracts/identity';
import { notificationsContract } from '@contracts/notifications';

/**
 * Services agreements calls over the internal API: `SignedInternalHttp` requires the URL of each in
 * `INTERNAL_API_BASE_URLS`, and the contract export writes them as the `callees` of agreements in `topology.json`.
 */
export const AGREEMENTS_CALLEES: readonly string[] = [
  filesContract.service,
  identityContract.service,
  notificationsContract.service,
];
