import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  IdentityErrorCode,
  RevokeUserSessionsRpc,
  type RevokedSessions,
  type RevokeUserSessionsInput,
} from '@contracts/identity';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import { UsersFacade } from '../../users/index.ts';
import { RevokeSessionsUseCase } from '../application/revoke-sessions.use-case.ts';

/** Internal RPC other services call to revoke every session of a user. */
@Injectable()
export class SessionsInternalHandler {
  constructor(
    private readonly revoke: RevokeSessionsUseCase,
    private readonly users: UsersFacade,
  ) {}

  /**
   * Internal RPC that revokes every session of a user.
   * @param input User and reason.
   * @returns How many were revoked.
   */
  @InternalHandler(RevokeUserSessionsRpc)
  async revokeUserSessions(
    input: RevokeUserSessionsInput,
  ): Promise<HandlerResult<RevokedSessions>> {
    const ref = await this.users.refOf(input.userId);
    if (ref === null) {
      throw new IdentityError(IdentityErrorCode.UserNotFound);
    }
    const revoked = await this.revoke.execute({
      user: ref,
      reason: input.reason,
    });
    return { outcome: RpcOutcome.success({ revoked }) };
  }
}
