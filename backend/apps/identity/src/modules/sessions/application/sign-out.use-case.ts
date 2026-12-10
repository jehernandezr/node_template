import { Injectable } from '@nestjs/common';
import { RevocationReason } from '@contracts/identity';
import { Clock, TransactionManager, UseCase } from '@platform/kernel';
import { SessionRepository } from '../ports/session.repository.ts';
import { SessionToken } from '../domain/session-token.ts';
import { GenerationMatch } from '../domain/session.ts';
import { SessionRevoker } from './session-revoker.ts';
import { SessionTokenIssuer } from './session-token-issuer.ts';

/**
 * Closes the session token's session. It is idempotent: a malformed token, one from a session that does not exist or
 * one already closed responds the same, without revealing anything.
 */
@Injectable()
export class SignOutUseCase implements UseCase<string | null, void> {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly issuer: SessionTokenIssuer,
    private readonly revoker: SessionRevoker,
    private readonly transactions: TransactionManager,
    private readonly clock: Clock,
  ) {}

  async execute(text: string | null): Promise<void> {
    const token = text === null ? null : SessionToken.parse(text);
    if (token === null) {
      return;
    }
    const ref = { userId: token.userId, homeTenantId: token.homeTenantId };
    await this.transactions.runInTransaction(async () => {
      const session = await this.sessions
        .forUser(ref)
        .find(token.userId, token.sessionId);
      const genuine =
        session !== undefined &&
        session.classify(
          token.generation,
          (generation) =>
            this.issuer.matches(session, generation, token.secret),
          this.clock.now(),
        ) !== GenerationMatch.Unknown;
      if (session !== undefined && genuine) {
        await this.revoker.revoke(session, RevocationReason.Logout);
      }
    });
  }
}
