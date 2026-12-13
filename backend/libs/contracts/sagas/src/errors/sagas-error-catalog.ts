import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { SagasErrorCode as C } from '../enums/identifiers.enum.ts';

const internal = ErrorSpecs.internal;

/** Catalog of the sagas codes, which only the company console sees. */
export const sagasErrorCatalog = defineErrorCatalog(C, {
  [C.SagaNotFound]: internal(
    404,
    false,
    'The saga does not exist in that tenant.',
  ),
  [C.SagaNotStopped]: internal(
    409,
    false,
    'The saga is not waiting for a person, or it cannot be undone from where it stopped.',
  ),
});
