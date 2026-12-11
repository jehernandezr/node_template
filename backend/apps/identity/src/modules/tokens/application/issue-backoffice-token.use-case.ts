import { Injectable } from '@nestjs/common';
import { TokenAudience, type BackofficeToken } from '@contracts/identity';
import type { UserActor } from '@platform/auth';
import { DurationMs, type UseCase } from '@platform/kernel';
import { IssueAccessTokenUseCase } from './issue-access-token.use-case.ts';

/**
 * Issues the access token with audience `backoffice` for the caller's session. The route already demands a
 * platform role and a recent MFA; the token keeps the session, tenant, `amr` and `auth_time` of the caller's
 * token, so the BFF sees the same MFA age.
 */
@Injectable()
export class IssueBackofficeTokenUseCase implements UseCase<
  UserActor,
  BackofficeToken
> {
  constructor(private readonly tokens: IssueAccessTokenUseCase) {}

  /**
   * Signs the backoffice token of the caller.
   * @param actor The authenticated caller.
   * @returns The token and when it expires.
   */
  async execute(actor: UserActor): Promise<BackofficeToken> {
    const issued = await this.tokens.execute({
      userId: actor.userId,
      tenantId: actor.tenantId,
      homeTenantId: actor.homeTenantId,
      sessionId: actor.sessionId,
      ...(actor.deviceId === undefined ? {} : { deviceId: actor.deviceId }),
      authMethods: actor.authMethods,
      authTime: new Date(actor.authTime * DurationMs.Second),
      sessionExpiresAt: new Date(actor.sessionExpiresAt * DurationMs.Second),
      audience: TokenAudience.Backoffice,
    });
    return {
      accessToken: issued.accessToken,
      accessExpiresAt: issued.accessExpiresAt.toISOString(),
    };
  }
}
