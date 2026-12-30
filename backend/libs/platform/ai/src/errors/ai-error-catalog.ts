import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { AiErrorCode } from './ai-error-code.enum.ts';

/**
 * Catalog of the `@platform/ai` codes. The service that runs the prompt maps them to its own public errors, so every
 * code is internal; only an unavailable provider may be retried.
 */
export const aiErrorCatalog = defineErrorCatalog(AiErrorCode, {
  [AiErrorCode.ProviderUnavailable]: ErrorSpecs.internal(
    503,
    true,
    'The model provider did not answer, limited the rate or failed; the same request can be sent again.',
  ),
  [AiErrorCode.RequestRejected]: ErrorSpecs.internal(
    502,
    false,
    'The model provider refused the request as malformed or unauthorized.',
  ),
  [AiErrorCode.Refused]: ErrorSpecs.internal(
    422,
    false,
    'The model declined the request for safety reasons, even after the fallback.',
  ),
  [AiErrorCode.InvalidOutput]: ErrorSpecs.internal(
    502,
    false,
    'The model answer does not match the output schema of the prompt.',
  ),
  [AiErrorCode.TurnLimit]: ErrorSpecs.internal(
    508,
    false,
    'A tool loop reached its turn limit before the model finished.',
  ),
  [AiErrorCode.UserLimitReached]: ErrorSpecs.internal(
    429,
    false,
    'The user spent their daily tokens; a call fits again once older ones leave the 24-hour window.',
  ),
});
