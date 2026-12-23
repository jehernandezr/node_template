import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { AnalyticsErrorCode } from './analytics-error-code.enum.ts';

/**
 * Catalog of the `@platform/analytics` codes: events and queries are built by the service, so their faults stay
 * internal; a store that did not answer, or a query it stopped, may be retried.
 */
export const analyticsErrorCatalog = defineErrorCatalog(AnalyticsErrorCode, {
  [AnalyticsErrorCode.InvalidEvent]: ErrorSpecs.internal(
    500,
    false,
    'An analytics event has a name, attribute or time the store cannot keep.',
  ),
  [AnalyticsErrorCode.InvalidQuery]: ErrorSpecs.internal(
    500,
    false,
    'An analytics query asks for an empty or inverted range or an unknown attribute name.',
  ),
  [AnalyticsErrorCode.QueryFailed]: ErrorSpecs.internal(
    502,
    true,
    'The analytical store failed or cancelled the query, or it ran past its time.',
  ),
  [AnalyticsErrorCode.StoreUnavailable]: ErrorSpecs.internal(
    503,
    true,
    'The event store did not take a batch; it stays buffered for the next flush.',
  ),
});
