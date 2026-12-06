import { defineCall } from '@contracts/platform';
import { IdentityErrorCode, IdentityCall } from '../enums/identifiers.enum.js';
import {
  GetUserProfileInputSchema,
  ReactivateUserInputSchema,
  SuspendUserInputSchema,
  UserCallResultSchema,
  UserProfileSchema,
} from '../schemas/user.schema.js';

/**
 * Suspends a user. Its reversal reactivates the account; the call is
 * idempotent because a saga can repeat it.
 */
export const SuspendUserCall = defineCall({
  id: IdentityCall.SuspendUser,
  input: SuspendUserInputSchema,
  output: UserCallResultSchema,
  idempotent: true,
  compensatedBy: IdentityCall.ReactivateUser,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Suspends a user and revokes their sessions.',
});

/** Reactivates a suspended user. Its reversal is to suspend them again. */
export const ReactivateUserCall = defineCall({
  id: IdentityCall.ReactivateUser,
  input: ReactivateUserInputSchema,
  output: UserCallResultSchema,
  idempotent: true,
  compensatedBy: IdentityCall.SuspendUser,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Reactivates a suspended user.',
});

/** Reads a user's profile. It does not modify data, so it declares no compensation. */
export const GetUserProfileCall = defineCall({
  id: IdentityCall.GetUserProfile,
  input: GetUserProfileInputSchema,
  output: UserProfileSchema,
  idempotent: true,
  mutating: false,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Returns the profile of a user.',
});
