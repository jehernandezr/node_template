import { Injectable } from '@nestjs/common';
import {
  RevocationScope,
  SessionRevokedEvent,
  TokensRevokedEvent,
  type SessionRevokedPayload,
  type TokensRevokedPayload,
} from '@contracts/identity';
import { Subscribe } from '@platform/messaging/nest';
import { SessionsFacade } from '../../application/sessions.facade.js';

/**
 * Replays the session revocations of identity into the shared auth state (queue `identity-auth-state`). The use
 * cases already write them right after the commit; this consumer is the durable path when that write is lost to a
 * Valkey outage or a crash. Every replay is idempotent and never moves a cut-off back, so the order of the events
 * does not matter.
 */
@Injectable()
export class SessionRevocationsConsumer {
  constructor(private readonly sessions: SessionsFacade) {}

  /**
   * Marks the revoked session again in the shared state.
   * @param data Published session revocation.
   */
  @Subscribe(SessionRevokedEvent)
  async onSessionRevoked(data: SessionRevokedPayload): Promise<void> {
    await this.sessions.replaySessionRevocation(data);
  }

  /**
   * Moves the epoch of a user whose every session was revoked. The other scopes have their own path.
   * @param data Published token revocation.
   */
  @Subscribe(TokensRevokedEvent)
  async onTokensRevoked(data: TokensRevokedPayload): Promise<void> {
    if (data.scope === RevocationScope.User) {
      await this.sessions.replayUserRevocation(data);
    }
  }
}
