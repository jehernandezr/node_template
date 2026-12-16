import { Injectable } from '@nestjs/common';
import {
  IdentityErrorCode,
  RevocationReason,
  UserStatus,
  SessionTokens,
} from '@contracts/identity';
import { AuthenticationError } from '@platform/auth';
import { Clock, TransactionManager, UseCase } from '@platform/kernel';
import { ShardingError, ShardingErrorCode } from '@platform/sharding';
import { IdentityDefaults } from '../../../shared/constants/identity-defaults.constants.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { UserRef } from '../../../shared/types/user-ref.type.ts';
import { CustomersFacade } from '../../customers/index.ts';
import { TenantsFacade } from '../../tenants/index.ts';
import { UsersFacade } from '../../users/index.ts';
import { GenerationMatch, Session } from '../domain/session.ts';
import { SessionRepository } from '../ports/session.repository.ts';
import { IdentitySettings } from '../../../identity.settings.ts';
import { SessionToken } from '../domain/session-token.ts';
import { SessionRevoker } from './session-revoker.ts';
import { SessionTokenIssuer } from './session-token-issuer.ts';

/** Result of the refresh transaction: the session token to hand out, or that the token was reused. */
interface RefreshOutcome {
  readonly sessionToken?: string;
  readonly reused: boolean;
}

/**
 * Rotates the session token and issues a new access token. The user, the tenant and the access token are
 * checked and signed before the rotation commits: a failure after rotating would leave the client without
 * the new generation, and its retry would revoke the session as theft. A token of the previous generation
 * within the grace receives the current session token without rotating again (two tabs, or a retry after a
 * lost answer); outside of it, it revokes the session. A generation whose secret does not verify answers as
 * an unknown token and does not touch the session, and so does a home tenant the directory does not know. A
 * customer session checks the customer account instead of a staff user.
 */
@Injectable()
export class RefreshSessionUseCase implements UseCase<
  string | null,
  SessionTokens
> {
  private static readonly UNROUTABLE: readonly string[] = [
    ShardingErrorCode.UnknownTenant,
    ShardingErrorCode.InvalidTenantId,
  ];

  constructor(
    private readonly sessions: SessionRepository,
    private readonly issuer: SessionTokenIssuer,
    private readonly revoker: SessionRevoker,
    private readonly users: UsersFacade,
    private readonly customers: CustomersFacade,
    private readonly tenants: TenantsFacade,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
    private readonly settings: IdentitySettings,
  ) {}

  /**
   * Trades a session token for a new access token and the next session token, revoking the session on reuse.
   * @param text Session token presented by the client.
   * @returns The new access token and, unless the web cookie carries it, the current session token.
   * @throws AuthenticationError `PLATFORM.AUTH.UNAUTHENTICATED` for an unknown or malformed token.
   * @throws IdentityError `IDENTITY.SESSION.REUSED` if a rotated token comes back after the grace.
   * @throws IdentityError `IDENTITY.SESSION.REVOKED`, `IDENTITY.SESSION.EXPIRED`, `IDENTITY.USER.SUSPENDED`
   *   or `IDENTITY.TENANT.SUSPENDED` when the session can no longer be used; `IDENTITY.SESSION.REVOKED` too when
   *   the customer of a customer session no longer has an active account.
   */
  async execute(text: string | null): Promise<SessionTokens> {
    const token = text === null ? null : SessionToken.parse(text);
    if (token === null) {
      throw AuthenticationError.unauthenticated('missing session token');
    }
    const ref = { userId: token.userId, homeTenantId: token.homeTenantId };
    const current = await this.sessions
      .forUser(ref)
      .find(token.userId, token.sessionId)
      .catch((error: unknown) => {
        if (
          error instanceof ShardingError &&
          RefreshSessionUseCase.UNROUTABLE.includes(error.code)
        ) {
          return null;
        }
        throw error;
      });
    if (current === null) {
      throw AuthenticationError.unauthenticated('unknown session');
    }
    await this.assertUsable(ref, current);
    const access = await this.issuer.accessToken(current);
    const outcome = await this.transactions.runInTransaction(() =>
      this.rotate(token, current),
    );
    if (outcome.reused) {
      throw new IdentityError(IdentityErrorCode.SessionReused);
    }
    return {
      accessToken: access.accessToken,
      accessExpiresAt: access.accessExpiresAt.toISOString(),
      ...(outcome.sessionToken === undefined
        ? {}
        : { sessionToken: outcome.sessionToken }),
    };
  }

  private async assertUsable(ref: UserRef, session: Session): Promise<void> {
    if (session.isCustomer()) {
      await this.customers.assertActive({
        customerId: ref.userId,
        tenantId: ref.homeTenantId,
      });
    } else {
      await this.assertUserUsable(ref);
    }
    await this.tenants.assertActive(session.snapshot().activeTenantId);
  }

  private async assertUserUsable(ref: UserRef): Promise<void> {
    const user = await this.users.getByRef(ref);
    if (user.status === UserStatus.Suspended) {
      throw new IdentityError(IdentityErrorCode.UserSuspended);
    }
    if (user.status === UserStatus.Deleted) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
  }

  private async rotate(
    token: SessionToken,
    signed: Session,
  ): Promise<RefreshOutcome> {
    const sessions = this.sessions.forUser({
      userId: token.userId,
      homeTenantId: token.homeTenantId,
    });
    const session = await sessions.findForUpdate(token.userId, token.sessionId);
    if (session === null) {
      throw AuthenticationError.unauthenticated('unknown session');
    }
    const now = this.clock.now();
    if (session.isRevoked()) {
      throw new IdentityError(IdentityErrorCode.SessionRevoked);
    }
    if (session.isExpired(now)) {
      throw new IdentityError(IdentityErrorCode.SessionExpired);
    }
    if (
      session.snapshot().activeTenantId !== signed.snapshot().activeTenantId
    ) {
      throw AuthenticationError.unauthenticated('session changed tenant');
    }
    switch (
      session.classify(
        token.generation,
        (generation) => this.issuer.matches(session, generation, token.secret),
        now,
      )
    ) {
      case GenerationMatch.Unknown:
        throw AuthenticationError.unauthenticated('unknown session token');
      case GenerationMatch.Reused:
        await this.revoker.revoke(session, RevocationReason.Compromised);
        return { reused: true };
      case GenerationMatch.Grace:
        return {
          sessionToken: this.issuer.sessionToken(session),
          reused: false,
        };
      case GenerationMatch.Current: {
        session.rotate(
          now,
          IdentityDefaults.refreshGraceMs,
          this.settings.values.SESSION_IDLE_TTL,
        );
        await sessions.update(session);
        return {
          sessionToken: this.issuer.sessionToken(session),
          reused: false,
        };
      }
    }
  }
}
