import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { ComplianceErrorCode } from './compliance-error-code.enum.ts';

/**
 * Catalog of the `@platform/compliance` codes. A bad subject and an unknown verification are public, so the caller
 * fixes its request; a provider outage is internal and retryable, so the onboarding waits instead of letting the
 * customer through unscreened.
 */
export const complianceErrorCatalog = defineErrorCatalog(ComplianceErrorCode, {
  [ComplianceErrorCode.InvalidSubject]: ErrorSpecs.pub(
    422,
    false,
    'The person or company to screen or verify has no name, a name too long, or a malformed field.',
  ),
  [ComplianceErrorCode.ProviderUnavailable]: ErrorSpecs.internal(
    503,
    true,
    'The screening or identity verification provider did not answer; the check runs again later.',
  ),
  [ComplianceErrorCode.UnknownVerification]: ErrorSpecs.pub(
    404,
    false,
    'No identity verification exists with that id.',
  ),
});
