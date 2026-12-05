import { ActingUser } from '@platform/auth';
import { ShardScopes } from '@platform/persistence';
import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  RevocationReason,
  SecurityAlertType,
  type ChangePasswordRequest,
} from '@contracts/identity';
import type { UserActor } from '@platform/auth';
import { TransactionManager } from '@platform/kernel';
import { IdentityError } from '../../../../shared/errors/identity.error.js';
import { SecurityAlerts } from '../../../alerts/index.js';
import { MfaFacade } from '../../../mfa/index.js';
import { SessionsFacade } from '../../../sessions/index.js';
import { UsersFacade } from '../../../users/index.js';
import { PasswordAcceptance } from '../password-acceptance.js';
import { PasswordVerifier } from '../password-verifier.js';

/**
 * Changes the password of the current session (requires step-up) and closes the other sessions. A wrong current
 * password counts against the per-user cap that second-factor codes also count against, so a stolen session cannot
 * guess the password.
 */
@Injectable()
export class ChangePasswordUseCase {
  constructor(
    private readonly verifier: PasswordVerifier,
    private readonly acceptance: PasswordAcceptance,
    private readonly mfa: MfaFacade,
    private readonly users: UsersFacade,
    private readonly sessions: SessionsFacade,
    private readonly alerts: SecurityAlerts,
    private readonly scopes: ShardScopes,
    private readonly transactions: TransactionManager,
  ) {}

  /**
   * Changes the user's password after checking the current one, revokes its other sessions and raises an alert.
   * @param actor Signed-in user.
   * @param request Current and new password.
   * @throws IdentityError `IDENTITY.MFA.TOO_MANY_ATTEMPTS`, with `Retry-After`, when the user spent the cap on wrong secrets.
   * @throws IdentityError `IDENTITY.PASSWORD.CURRENT_INVALID` when the current password does not match.
   */
  async execute(
    actor: UserActor,
    request: ChangePasswordRequest,
  ): Promise<void> {
    const ref = ActingUser.refOf(actor);
    const matched = await this.mfa.checkUnderFailureCap(ref, () =>
      this.verifier.verify(ref, request.currentPassword),
    );
    if (!matched) {
      throw new IdentityError(IdentityErrorCode.PasswordCurrentInvalid);
    }
    const user = await this.users.getByRef(ref);
    await this.acceptance.assert(request.newPassword, user.email);
    await this.scopes.inUserShard(ref, () =>
      this.transactions.runInTransaction(() =>
        this.verifier.store(ref, request.newPassword),
      ),
    );
    await this.sessions.revokeUserSessions(
      ref,
      RevocationReason.PasswordChanged,
      {
        except: actor.sessionId,
      },
    );
    await this.alerts.raise({
      type: SecurityAlertType.PasswordChanged,
      user: ref,
    });
  }
}
