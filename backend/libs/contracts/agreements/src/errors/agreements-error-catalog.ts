import {
  defineErrorCatalog,
  ErrorSpecs,
  ProblemDetailKey,
} from '@contracts/platform';
import { AgreementsErrorCode as C } from '../enums/identifiers.enum.ts';

const pub = ErrorSpecs.pub;

/** Catalog of the agreements codes. */
export const agreementsErrorCatalog = defineErrorCatalog(C, {
  [C.AgreementNotFound]: pub(404, false, 'The agreement does not exist.'),
  [C.AgreementConflict]: pub(
    409,
    false,
    'The key already names an agreement with another type, subject, requirement or revocability.',
  ),
  [C.VersionNotFound]: pub(404, false, 'The version does not exist.'),
  [C.VersionNotCurrent]: pub(
    409,
    false,
    'The version is not the one in force: accept the current version.',
  ),
  [C.VersionHashMismatch]: pub(
    409,
    false,
    'The hash does not match the document of the version.',
  ),
  [C.VersionOutOfOrder]: pub(
    409,
    false,
    'A new version cannot take effect before the latest one.',
  ),
  [C.NotInAudience]: pub(
    403,
    false,
    'The version does not apply to this person or tenant.',
  ),
  [C.WrongSubject]: pub(
    409,
    false,
    'The agreement binds the other subject: use the route for the person or for the tenant.',
  ),
  [C.NotRevocable]: pub(409, false, 'The agreement cannot be withdrawn.'),
  [C.NotAccepted]: pub(
    409,
    false,
    'There is no acceptance in force to withdraw.',
  ),
  [C.AcceptanceRequired]: pub(
    403,
    false,
    'Accept the pending agreements before using this.',
    [ProblemDetailKey.Agreements],
  ),
  [C.CodeRequired]: pub(
    400,
    false,
    'The agreement is accepted with a code: request one and send it with the acceptance.',
  ),
  [C.CodeInvalid]: pub(
    400,
    false,
    'The code is wrong, expired or already used: request a new one.',
  ),
  [C.SignatureRequired]: pub(
    400,
    false,
    'The agreement is signed with a registered device: send its signature with the acceptance.',
  ),
  [C.SignatureInvalid]: pub(
    400,
    false,
    'The device signature does not hold for this person, version and document.',
  ),
  [C.CodeNotNeeded]: pub(
    409,
    false,
    'The agreement is accepted without a code.',
  ),
});
