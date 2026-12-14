import type { AccessTokenClaims } from '@contracts/identity';
import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { AuthMethodReference, TokenAudience } from '@contracts/identity';
import { AccessTokenFormat } from '../../jwt/access-token-format.ts';
import { JwtAlgorithm } from '../../jwt/jwt-algorithm.enum.ts';
import { JwtCodec } from '../../jwt/jwt-codec.ts';
import type { TestKeyPair } from './test-key-pair.ts';

/**
 * Builds signed access tokens for the tests. The defaults form a
 * valid token with a 10 minute lifetime issued at `issuedAt`; each `with...` method
 * changes only what matters in the test.
 */
export class AccessTokenBuilder {
  private static readonly ids = new SequentialIdGenerator();
  static readonly USER_ID = AccessTokenBuilder.ids.next().toString();
  static readonly TENANT_ID = AccessTokenBuilder.ids.next().toString();
  static readonly HOME_TENANT_ID = AccessTokenBuilder.ids.next().toString();
  static readonly SESSION_ID = AccessTokenBuilder.ids.next().toString();
  static readonly TOKEN_ID = AccessTokenBuilder.ids.next().toString();

  /**
   * An id that none of the default claims uses, for a second user, session or tenant in a test.
   * @returns A new UUIDv7, after the named ones.
   */
  static anotherId(): string {
    return AccessTokenBuilder.ids.next().toString();
  }

  private constructor(
    private readonly header: Readonly<Record<string, unknown>>,
    private readonly claims: Readonly<Record<string, unknown>>,
  ) {}

  /**
   * Valid token: `iss` `https://identity.test`, `aud` `api`, `amr` `['pwd']`,
   * `pv` `'1.1'`, the builder's named ids and `iat`, `auth_time` equal to
   * `issuedAt` (epoch in seconds); `exp` at 600 s and `sxp` at 8 hours.
   */
  static aToken(issuedAt: number): AccessTokenBuilder {
    return new AccessTokenBuilder(
      { alg: JwtAlgorithm.Es256, typ: AccessTokenFormat.TYPE },
      {
        iss: 'https://identity.test',
        aud: TokenAudience.Api,
        sub: AccessTokenBuilder.USER_ID,
        tid: AccessTokenBuilder.TENANT_ID,
        htid: AccessTokenBuilder.HOME_TENANT_ID,
        sid: AccessTokenBuilder.SESSION_ID,
        amr: [AuthMethodReference.Password],
        auth_time: issuedAt,
        roles: [],
        proles: [],
        pv: '1.1',
        rgn: 'us',
        sxp: issuedAt + 28_800,
        iat: issuedAt,
        exp: issuedAt + 600,
        jti: AccessTokenBuilder.TOKEN_ID,
      },
    );
  }

  withClaims(overrides: Partial<AccessTokenClaims>): AccessTokenBuilder {
    return new AccessTokenBuilder(this.header, {
      ...this.claims,
      ...overrides,
    });
  }

  /** Removes a claim from the payload, to test incomplete tokens. */
  withoutClaim(name: keyof AccessTokenClaims): AccessTokenBuilder {
    const copy: Record<string, unknown> = { ...this.claims };
    delete copy[name];
    return new AccessTokenBuilder(this.header, copy);
  }

  /** Replaces header fields, for example an invalid `alg` or `typ`. */
  withHeader(overrides: Readonly<Record<string, unknown>>): AccessTokenBuilder {
    return new AccessTokenBuilder(
      { ...this.header, ...overrides },
      this.claims,
    );
  }

  /** Returns the compact token signed with the key and the `kid` of `keyPair`. */
  sign(keyPair: TestKeyPair): string {
    return JwtCodec.sign(
      { kid: keyPair.kid, ...this.header },
      this.claims,
      keyPair.privateKey,
    );
  }
}
