import { createHash, verify } from 'node:crypto';
import { IdentityErrorCode, SocialProvider } from '@contracts/identity';
import type { JwksKeySource } from '@platform/auth';
import type { Clock } from '@platform/kernel';
import type { EphemeralStore } from '../../../shared/ephemeral/ephemeral-store.ts';
import { IdentityCacheKey } from '../../../shared/enums/identity-cache-key.enum.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';
import type { VerifiedSocialIdentity } from '../domain/verified-social-identity.ts';
import { SocialTokenVerifier } from '../ports/social-token-verifier.ts';

/** Where one provider publishes its keys, the issuers it signs as and the client ids its tokens may be for. */
export interface OidcProviderSettings {
  readonly issuers: readonly string[];
  readonly clientIds: readonly string[];
  readonly keys: JwksKeySource;
}

/**
 * ID tokens of Google and Apple, signed with RS256 by a key of the provider's JWKS. The token must name a configured
 * client id as audience, be unexpired within a minute of skew and carry the client's nonce, raw or as its SHA-256 in
 * hex (Apple's native flow hashes it). Each nonce opens one sign-in: it is spent in Valkey until the token expires.
 */
export class OidcSocialTokenVerifier extends SocialTokenVerifier {
  /** Where Google and Apple publish their keys and the issuers they sign as. */
  static readonly PROVIDERS: Readonly<
    Record<
      SocialProvider,
      { readonly jwksUrl: string; readonly issuers: readonly string[] }
    >
  > = {
    [SocialProvider.Google]: {
      jwksUrl: 'https://www.googleapis.com/oauth2/v3/certs',
      issuers: ['https://accounts.google.com', 'accounts.google.com'],
    },
    [SocialProvider.Apple]: {
      jwksUrl: 'https://appleid.apple.com/auth/keys',
      issuers: ['https://appleid.apple.com'],
    },
  };

  /** Clock skew tolerated on `exp` and `iat`. */
  static readonly SKEW_MS = 60_000;

  private static readonly SEGMENT = /^[A-Za-z0-9_-]+$/;

  constructor(
    private readonly providers: ReadonlyMap<
      SocialProvider,
      OidcProviderSettings
    >,
    private readonly nonces: EphemeralStore,
    private readonly clock: Clock,
  ) {
    super();
  }

  override async verify(
    provider: SocialProvider,
    idToken: string,
    nonce: string,
  ): Promise<VerifiedSocialIdentity> {
    const settings = this.providers.get(provider);
    if (settings === undefined || settings.clientIds.length === 0) {
      throw new IdentityError(
        IdentityErrorCode.CustomerSocialProviderUnavailable,
      );
    }
    const claims = await this.signedClaims(settings, idToken);
    const expiresAtMs = this.checkClaims(settings, claims, nonce);
    const subject = claims['sub'];
    if (typeof subject !== 'string' || subject.length === 0) {
      throw OidcSocialTokenVerifier.invalid();
    }
    const fresh = await this.nonces.setIfAbsent(
      [
        IdentityCacheKey.SocialNonce,
        provider,
        OidcSocialTokenVerifier.sha256(nonce),
      ].join(':'),
      '1',
      Math.max(
        1,
        expiresAtMs +
          OidcSocialTokenVerifier.SKEW_MS -
          this.clock.now().getTime(),
      ),
    );
    if (!fresh) {
      throw OidcSocialTokenVerifier.invalid();
    }
    const email = claims['email'];
    const name = claims['name'];
    return {
      provider,
      subject,
      ...(typeof email === 'string' ? { email } : {}),
      emailVerified:
        claims['email_verified'] === true ||
        claims['email_verified'] === 'true',
      ...(typeof name === 'string' ? { name } : {}),
    };
  }

  private async signedClaims(
    settings: OidcProviderSettings,
    idToken: string,
  ): Promise<Record<string, unknown>> {
    const parts = idToken.split('.');
    const [header, payload, signature] = parts;
    if (
      parts.length !== 3 ||
      header === undefined ||
      payload === undefined ||
      signature === undefined ||
      !parts.every((part) => OidcSocialTokenVerifier.SEGMENT.test(part))
    ) {
      throw OidcSocialTokenVerifier.invalid();
    }
    const head = OidcSocialTokenVerifier.json(header);
    if (head['alg'] !== 'RS256' || typeof head['kid'] !== 'string') {
      throw OidcSocialTokenVerifier.invalid();
    }
    const key = await settings.keys.keyFor(head['kid']);
    if (
      key === null ||
      !verify(
        'RSA-SHA256',
        Buffer.from(`${header}.${payload}`),
        key,
        Buffer.from(signature, 'base64url'),
      )
    ) {
      throw OidcSocialTokenVerifier.invalid();
    }
    return OidcSocialTokenVerifier.json(payload);
  }

  private checkClaims(
    settings: OidcProviderSettings,
    claims: Record<string, unknown>,
    nonce: string,
  ): number {
    const nowMs = this.clock.now().getTime();
    const { iss, aud, exp, iat } = claims;
    const audiences = Array.isArray(aud) ? aud : [aud];
    const valid =
      typeof iss === 'string' &&
      settings.issuers.includes(iss) &&
      audiences.some(
        (audience) =>
          typeof audience === 'string' && settings.clientIds.includes(audience),
      ) &&
      typeof exp === 'number' &&
      exp * 1000 + OidcSocialTokenVerifier.SKEW_MS > nowMs &&
      (typeof iat !== 'number' ||
        iat * 1000 - OidcSocialTokenVerifier.SKEW_MS <= nowMs) &&
      (claims['nonce'] === nonce ||
        claims['nonce'] === OidcSocialTokenVerifier.sha256(nonce));
    if (!valid) {
      throw OidcSocialTokenVerifier.invalid();
    }
    return (exp as number) * 1000;
  }

  private static json(segment: string): Record<string, unknown> {
    try {
      const value: unknown = JSON.parse(
        Buffer.from(segment, 'base64url').toString('utf8'),
      );
      if (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value)
      ) {
        return value as Record<string, unknown>;
      }
    } catch {}
    throw OidcSocialTokenVerifier.invalid();
  }

  private static sha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  private static invalid(): IdentityError {
    return new IdentityError(IdentityErrorCode.AuthInvalidCredentials);
  }
}
