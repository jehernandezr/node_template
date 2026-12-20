import {
  createHash,
  generateKeyPairSync,
  sign,
  type KeyObject,
} from 'node:crypto';
import { IdentityErrorCode, SocialProvider } from '@contracts/identity';
import { JwksKeySource } from '@platform/auth';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryEphemeralStore } from '../../../../__tests__/utils/index.ts';
import { OidcSocialTokenVerifier } from '../oidc-social-token-verifier.ts';

const CLIENT = 'shop.example.app';
const ISSUER = 'https://accounts.google.com';
const NONCE = 'n'.repeat(32);

class StaticKeys extends JwksKeySource {
  constructor(private readonly keys: ReadonlyMap<string, KeyObject>) {
    super();
  }

  override async keyFor(kid: string): Promise<KeyObject | null> {
    return this.keys.get(kid) ?? null;
  }
}

class TokenFixture {
  readonly clock = new FixedClock();
  readonly pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
  readonly verifier = new OidcSocialTokenVerifier(
    new Map([
      [
        SocialProvider.Google,
        {
          issuers: [ISSUER],
          clientIds: [CLIENT],
          keys: new StaticKeys(new Map([['g1', this.pair.publicKey]])),
        },
      ],
      [
        SocialProvider.Apple,
        { issuers: [], clientIds: [], keys: new StaticKeys(new Map()) },
      ],
    ]),
    new InMemoryEphemeralStore(this.clock),
    this.clock,
  );

  token(
    claims: Record<string, unknown> = {},
    header: Record<string, unknown> = { alg: 'RS256', kid: 'g1' },
    key: KeyObject = this.pair.privateKey,
  ): string {
    const nowS = Math.floor(this.clock.now().getTime() / 1000);
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const input = `${encode(header)}.${encode({
      iss: ISSUER,
      aud: CLIENT,
      sub: 'google-sub-1',
      email: 'Carla@Example.com',
      email_verified: true,
      name: 'Carla',
      nonce: NONCE,
      iat: nowS,
      exp: nowS + 3600,
      ...claims,
    })}`;
    const signature = sign('RSA-SHA256', Buffer.from(input), key);
    return `${input}.${signature.toString('base64url')}`;
  }

  verify(token: string, nonce = NONCE, provider = SocialProvider.Google) {
    return this.verifier.verify(provider, token, nonce);
  }
}

const invalid = { code: IdentityErrorCode.AuthInvalidCredentials };

describe('OidcSocialTokenVerifier', () => {
  it('returns what a valid Google token asserts', async () => {
    const fixture = new TokenFixture();

    await expect(fixture.verify(fixture.token())).resolves.toEqual({
      provider: SocialProvider.Google,
      subject: 'google-sub-1',
      email: 'Carla@Example.com',
      emailVerified: true,
      name: 'Carla',
    });
  });

  it('accepts the nonce hashed with SHA-256, as Apple sends it, and email_verified as a string', async () => {
    const fixture = new TokenFixture();
    const hashed = createHash('sha256').update(NONCE).digest('hex');

    await expect(
      fixture.verify(fixture.token({ nonce: hashed, email_verified: 'true' })),
    ).resolves.toMatchObject({ emailVerified: true });
  });

  it('spends the nonce, so the same token signs in once', async () => {
    const fixture = new TokenFixture();
    const token = fixture.token();
    await fixture.verify(token);

    await expect(fixture.verify(token)).rejects.toMatchObject(invalid);
  });

  it.each([
    ['another issuer', { iss: 'https://evil.example' }],
    ['another audience', { aud: 'other.app' }],
    ['an expired token', { exp: 1 }],
    ['a token issued in the future', { iat: 4_000_000_000 }],
    ['another nonce', { nonce: 'x'.repeat(32) }],
    ['no subject', { sub: '' }],
  ])('refuses %s', async (_name, claims) => {
    const fixture = new TokenFixture();

    await expect(fixture.verify(fixture.token(claims))).rejects.toMatchObject(
      invalid,
    );
  });

  it('accepts an audience list that names the client', async () => {
    const fixture = new TokenFixture();

    await expect(
      fixture.verify(fixture.token({ aud: ['other.app', CLIENT] })),
    ).resolves.toMatchObject({ subject: 'google-sub-1' });
  });

  it.each([
    ['an HS256 header', { alg: 'HS256', kid: 'g1' }],
    ['an unknown kid', { alg: 'RS256', kid: 'g9' }],
    ['no kid', { alg: 'RS256' }],
  ])('refuses %s', async (_name, header) => {
    const fixture = new TokenFixture();

    await expect(
      fixture.verify(fixture.token({}, header)),
    ).rejects.toMatchObject(invalid);
  });

  it('refuses a token signed by another key, and one that is not a JWT', async () => {
    const fixture = new TokenFixture();
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 });

    await expect(
      fixture.verify(fixture.token({}, undefined, other.privateKey)),
    ).rejects.toMatchObject(invalid);
    await expect(fixture.verify('not-a-jwt')).rejects.toMatchObject(invalid);
  });

  it('answers that a provider without client ids is unavailable', async () => {
    const fixture = new TokenFixture();

    await expect(
      fixture.verify(fixture.token(), NONCE, SocialProvider.Apple),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.CustomerSocialProviderUnavailable,
    });
  });
});
