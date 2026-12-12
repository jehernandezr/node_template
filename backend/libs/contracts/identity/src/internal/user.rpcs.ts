import { defineRpc } from '@contracts/platform';
import { IdentityErrorCode, IdentityRpc } from '../enums/identifiers.enum.ts';
import {
  GetUserProfileInputSchema,
  ReactivateUserInputSchema,
  SuspendUserInputSchema,
  UserRpcResultSchema,
  UserProfileSchema,
} from '../schemas/user.schema.ts';

/**
 * Suspends a user. Its reversal reactivates the account; the RPC is
 * idempotent because a saga can repeat it.
 */
export const SuspendUserRpc = defineRpc({
  id: IdentityRpc.SuspendUser,
  input: SuspendUserInputSchema,
  output: UserRpcResultSchema,
  idempotent: true,
  compensatedBy: IdentityRpc.ReactivateUser,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Suspends a user and revokes their sessions.',
});

/** Reactivates a suspended user. Its reversal is to suspend them again. */
export const ReactivateUserRpc = defineRpc({
  id: IdentityRpc.ReactivateUser,
  input: ReactivateUserInputSchema,
  output: UserRpcResultSchema,
  idempotent: true,
  compensatedBy: IdentityRpc.SuspendUser,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Reactivates a suspended user.',
});

/** Reads a user's profile. It does not modify data, so it declares no compensation. */
export const GetUserProfileRpc = defineRpc({
  id: IdentityRpc.GetUserProfile,
  input: GetUserProfileInputSchema,
  output: UserProfileSchema,
  idempotent: true,
  mutating: false,
  errors: [IdentityErrorCode.UserNotFound],
  timeoutMs: 3000,
  description: 'Returns the profile of a user.',
});
