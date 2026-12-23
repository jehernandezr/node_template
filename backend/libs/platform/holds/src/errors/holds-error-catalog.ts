import { defineErrorCatalog, ErrorSpecs } from '@contracts/platform';
import { HoldsErrorCode } from './holds-error-code.enum.ts';

/**
 * Catalog of the `@platform/holds` codes. All are public: the buyer is told which units someone else holds or bought,
 * or that their own hold ran out, and picks again.
 */
export const holdsErrorCatalog = defineErrorCatalog(HoldsErrorCode, {
  [HoldsErrorCode.InvalidHold]: ErrorSpecs.pub(
    422,
    false,
    'The hold asks for no units, repeats one, asks for too many or for a time outside the allowed range.',
  ),
  [HoldsErrorCode.UnitHeld]: ErrorSpecs.pub(
    409,
    false,
    'Another buyer holds some of the units; they free up if that hold runs out.',
  ),
  [HoldsErrorCode.UnitTaken]: ErrorSpecs.pub(
    409,
    false,
    'Some of the units are already sold or assigned.',
  ),
  [HoldsErrorCode.HoldExpired]: ErrorSpecs.pub(
    410,
    false,
    'The hold ran out or was released before it was confirmed.',
  ),
});
