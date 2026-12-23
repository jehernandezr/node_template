import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { MediaErrorCode } from './media-error-code.enum.ts';

/**
 * Catalog of the `@platform/media` codes. A bad request and an unknown job or channel are public, so the caller fixes
 * it; a provider outage is internal and retryable.
 */
export const mediaErrorCatalog = defineErrorCatalog(MediaErrorCode, {
  [MediaErrorCode.InvalidMedia]: ErrorSpecs.pub(
    422,
    false,
    'The source, renditions, channel or playback grant asked for break a limit of the media pipeline.',
  ),
  [MediaErrorCode.UnknownJob]: ErrorSpecs.pub(
    404,
    false,
    'No transcoding job exists with that id.',
  ),
  [MediaErrorCode.UnknownChannel]: ErrorSpecs.pub(
    404,
    false,
    'No live channel exists with that id.',
  ),
  [MediaErrorCode.ProviderUnavailable]: ErrorSpecs.internal(
    503,
    true,
    'The transcoding, live or key provider did not answer; the call runs again later.',
  ),
});
