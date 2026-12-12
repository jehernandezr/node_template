import type { ErrorCatalogEntry } from '@contracts/platform';
import { sagasContract } from '@contracts/sagas';
import { PLATFORM_LIBRARY_ERROR_CATALOGS } from '@platform/service';
import { tenantMoveErrorCatalog } from '@platform/tenant-move';
import { sagaErrorCatalog } from '../../modules/sagas/application/saga-error.ts';

/** Error catalogs sagas responds with: those of its contract and those of the libraries it uses. */
export const SAGAS_ERROR_CATALOGS: readonly (readonly ErrorCatalogEntry[])[] = [
  ...Object.values(sagasContract.errors),
  ...PLATFORM_LIBRARY_ERROR_CATALOGS,
  tenantMoveErrorCatalog,
  sagaErrorCatalog,
];
