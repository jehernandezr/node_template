import type { ErrorCatalogEntry } from '@contracts/platform';
import { agreementsContract } from '@contracts/agreements';
import { PLATFORM_LIBRARY_ERROR_CATALOGS } from '@platform/service';
import { tenantMoveErrorCatalog } from '@platform/tenant-move';

/** Error catalogs agreements responds with: those of its contract and those of the libraries it uses. */
export const AGREEMENTS_ERROR_CATALOGS: readonly (readonly ErrorCatalogEntry[])[] =
  [
    ...Object.values(agreementsContract.errors),
    ...PLATFORM_LIBRARY_ERROR_CATALOGS,
    tenantMoveErrorCatalog,
  ];
