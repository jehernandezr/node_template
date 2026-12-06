import { Injectable } from '@nestjs/common';
import type { SessionAccess } from '@contracts/identity';
import type { UserActor } from '@platform/auth';
import { SessionsFacade } from '../../../sessions/index.js';
import { AccessResolver } from '../access-resolver.js';

/** The access of the current session, to fill the front-end session. */
@Injectable()
export class GetSessionAccessUseCase {
  constructor(
    private readonly resolver: AccessResolver,
    private readonly sessions: SessionsFacade,
  ) {}

  /**
   * Reads the tenant, roles and permissions of the signed-in user for the front.
   * @param actor Signed-in user.
   * @returns The access of the session.
   */
  async execute(actor: UserActor): Promise<SessionAccess> {
    const access = await this.resolver.resolve(actor.userId, actor.tenantId);
    const mfaVerifiedAt = await this.sessions.mfaVerifiedAt({
      sessionId: actor.sessionId,
      userId: actor.userId,
      homeTenantId: actor.homeTenantId,
    });
    return {
      userId: actor.userId,
      tenantId: actor.tenantId,
      sessionId: actor.sessionId,
      ...access,
      mfaVerifiedAt: mfaVerifiedAt?.toISOString() ?? null,
    };
  }
}
