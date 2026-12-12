import { Access, defineRoute, HttpMethod } from '@contracts/platform';
import { MfaRules } from '../constants/identity.constants.ts';
import { IdentityErrorCode, IdentityRoute } from '../enums/identifiers.enum.ts';
import { AccountDeletionStartedSchema } from '../schemas/orchestration.schema.ts';
import { SessionGuardErrors } from './session-guard.errors.ts';

/**
 * `POST /v1/me/deletion`: starts the deletion of the account. Requires a recent MFA, and the last owner of a
 * tenant with other members hands over ownership first.
 */
export const StartAccountDeletionRoute = defineRoute({
  id: IdentityRoute.StartAccountDeletion,
  method: HttpMethod.Post,
  path: '/v1/me/deletion',
  response: AccountDeletionStartedSchema,
  successStatus: 202,
  errors: [
    ...SessionGuardErrors,
    IdentityErrorCode.MfaStepUpRequired,
    IdentityErrorCode.AccessLastOwner,
  ],
  access: Access.authenticated({
    mfaMaxAgeMinutes: MfaRules.stepUpMaxAgeMinutes,
  }),
  description:
    'Starts the deletion of the account of the authenticated user, unless they are the last owner of a tenant with other members. The saga is read with its id.',
});
