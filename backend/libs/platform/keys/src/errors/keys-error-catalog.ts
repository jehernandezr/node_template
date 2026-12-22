import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { KeysErrorCode } from './keys-error-code.enum.ts';

/** Catalog of the `@platform/keys` codes; none reaches the client. */
export const keysErrorCatalog = defineErrorCatalog(KeysErrorCode, {
  [KeysErrorCode.UnreadableSealedValue]: ErrorSpecs.internal(
    500,
    false,
    'The sealed value is malformed, was altered or belongs to another context.',
  ),
  [KeysErrorCode.MalformedSignature]: ErrorSpecs.internal(
    500,
    false,
    'The key service returned a signature that is not P-256 DER.',
  ),
});
