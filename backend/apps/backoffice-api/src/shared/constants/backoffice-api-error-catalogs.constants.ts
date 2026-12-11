import type { ErrorCatalogEntry } from '@contracts/platform';
import { backofficeApiContract } from '@contracts/backoffice-api';
import { PLATFORM_LIBRARY_ERROR_CATALOGS } from '@platform/service';
import { tenantMoveErrorCatalog } from '@platform/tenant-move';

/** Error catalogs backoffice-api responds with: those of its contract and those of the libraries it uses. */
export const BACKOFFICE_API_ERROR_CATALOGS: readonly (readonly ErrorCatalogEntry[])[] =
  [
    ...Object.values(backofficeApiContract.errors),
    ...PLATFORM_LIBRARY_ERROR_CATALOGS,
    tenantMoveErrorCatalog,
  ];
