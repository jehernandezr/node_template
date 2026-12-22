import {
  AgreementsErrorCode,
  agreementsErrorCatalog,
} from '@contracts/agreements';
import type { ErrorCatalogEntry } from '@contracts/platform';

/** The code a service that guards routes with agreements returns; its text and status are those of the contract. */
export const agreementsGateErrorCatalog: readonly ErrorCatalogEntry[] =
  agreementsErrorCatalog.filter(
    (entry) => entry.code === AgreementsErrorCode.AcceptanceRequired,
  );
