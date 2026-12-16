import { Injectable } from '@nestjs/common';
import type { SessionTokens, SignInResponse } from '@contracts/identity';
import { ClientChannel, type HttpExchange } from '@platform/http';
import { IdentitySettings } from '../../identity.settings.ts';

/**
 * Delivers the session token of a sign-in response according to the channel: on the web it goes only in the
 * `__Host-session` cookie, which lasts as long as the session's inactivity, and never in the body; in the native
 * app, in the body.
 */
@Injectable()
export class SessionDelivery {
  constructor(private readonly settings: IdentitySettings) {}

  /**
   * Returns the response to send, moving the session token to the cookie on the web channel.
   * @param response Response of the sign-in.
   * @param exchange Request and response of the exchange.
   * @returns The response to send.
   */
  deliver(response: SignInResponse, exchange: HttpExchange): SignInResponse {
    return response.tokens === undefined
      ? response
      : { ...response, tokens: this.deliverTokens(response.tokens, exchange) };
  }

  /**
   * Returns the tokens to send, moving the session token to the cookie on the web channel.
   * @param tokens Tokens of the opened session.
   * @param exchange Request and response of the exchange.
   * @returns The tokens to send.
   */
  deliverTokens(tokens: SessionTokens, exchange: HttpExchange): SessionTokens {
    if (
      exchange.client.channel !== ClientChannel.Web ||
      tokens.sessionToken === undefined
    ) {
      return tokens;
    }
    exchange.setSessionCookie(
      tokens.sessionToken,
      this.settings.values.SESSION_IDLE_TTL,
    );
    return {
      accessToken: tokens.accessToken,
      accessExpiresAt: tokens.accessExpiresAt,
    };
  }
}
