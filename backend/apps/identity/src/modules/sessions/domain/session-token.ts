import {
  encodeOpaqueToken,
  parseOpaqueToken,
} from '../../../shared/utils/opaque-token.ts';

/**
 * Opaque session token `st1_<user>_<home tenant>_<session>_<generation>_<secret>`. The route leads to the
 * row without querying the catalog; the secret of each generation is derived from the session's salt.
 */
export class SessionToken {
  static readonly PREFIX = 'st1';
  private static readonly ROUTE_PARTS = 4;
  private static readonly GENERATION = /^\d{1,9}$/;
  private static readonly ID =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

  constructor(
    readonly userId: string,
    readonly homeTenantId: string,
    readonly sessionId: string,
    readonly generation: number,
    readonly secret: Buffer,
  ) {}

  /**
   * `undefined` if the text is not a well-formed session token: its user, home tenant and session are lower-case
   * UUIDs, so a forged route never reaches the shard router.
   * @param text Token text.
   * @returns The token, or `undefined`.
   */
  static parse(text: string): SessionToken | undefined {
    const parsed = parseOpaqueToken(
      text,
      SessionToken.PREFIX,
      SessionToken.ROUTE_PARTS,
    );
    if (parsed === undefined) {
      return undefined;
    }
    const [userId, homeTenantId, sessionId, generation] = parsed.route;
    if (
      userId === undefined ||
      homeTenantId === undefined ||
      sessionId === undefined ||
      generation === undefined ||
      !SessionToken.GENERATION.test(generation) ||
      ![userId, homeTenantId, sessionId].every((part) =>
        SessionToken.ID.test(part),
      )
    ) {
      return undefined;
    }
    return new SessionToken(
      userId,
      homeTenantId,
      sessionId,
      Number(generation),
      parsed.secret,
    );
  }

  /**
   * Formats the token for the cookie or the bearer header.
   * @returns The token text.
   */
  format(): string {
    return encodeOpaqueToken(
      SessionToken.PREFIX,
      [this.userId, this.homeTenantId, this.sessionId, String(this.generation)],
      this.secret,
    );
  }
}
