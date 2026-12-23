import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { PlacesErrorCode } from './places-error-code.enum.ts';

/** Catalog of the `@platform/places` codes: all describe input the caller can fix, so they are public. */
export const placesErrorCatalog = defineErrorCatalog(PlacesErrorCode, {
  [PlacesErrorCode.InvalidPlace]: ErrorSpecs.pub(
    422,
    false,
    'The place has a missing name, a bad country code, coordinates out of range or a search radius out of range.',
  ),
  [PlacesErrorCode.UnknownTimeZone]: ErrorSpecs.pub(
    422,
    false,
    'The time zone is not an IANA zone name such as America/Bogota.',
  ),
  [PlacesErrorCode.InvalidLocalTime]: ErrorSpecs.pub(
    422,
    false,
    'The local date or time is not in YYYY-MM-DD and HH:mm form.',
  ),
});
