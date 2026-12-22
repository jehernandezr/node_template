import type { ErrorCatalogEntry } from '@contracts/platform';
import { filesContract } from '@contracts/files';
import { filesErrorCatalog } from '@platform/files';
import { quotasErrorCatalog } from '@platform/quotas';
import { PLATFORM_LIBRARY_ERROR_CATALOGS } from '@platform/service';
import { tenantMoveErrorCatalog } from '@platform/tenant-move';

/** Error catalogs files responds with: those of its contract and those of the libraries it uses. */
export const FILES_ERROR_CATALOGS: readonly (readonly ErrorCatalogEntry[])[] = [
  ...Object.values(filesContract.errors),
  ...PLATFORM_LIBRARY_ERROR_CATALOGS,
  tenantMoveErrorCatalog,
  filesErrorCatalog,
  quotasErrorCatalog,
];
