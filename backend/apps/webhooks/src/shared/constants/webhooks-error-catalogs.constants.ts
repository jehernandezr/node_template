import type { ErrorCatalogEntry } from '@contracts/platform';
import { webhooksContract } from '@contracts/webhooks';
import { PLATFORM_LIBRARY_ERROR_CATALOGS } from '@platform/service';
import { tenantMoveErrorCatalog } from '@platform/tenant-move';

/** Error catalogs webhooks responds with: those of its contract and those of the libraries it uses. */
export const WEBHOOKS_ERROR_CATALOGS: readonly (readonly ErrorCatalogEntry[])[] =
  [
    ...Object.values(webhooksContract.errors),
    ...PLATFORM_LIBRARY_ERROR_CATALOGS,
    tenantMoveErrorCatalog,
  ];
