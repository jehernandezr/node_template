import { generateKeyPairSync, sign, verify } from 'node:crypto';
import { FixedClock } from '@platform/kernel/test-utils';
import { KeysErrorCode } from '../errors/keys-error-code.enum.ts';
import { LocalTokenSigner } from '../local-token-signer.ts';
import { SignedTokenReader } from '../signed-token-reader.ts';
import { TokenSigner } from '../token-signer.ts';

describe('TokenSigner', () => {
  const clock = new FixedClock();
  const seconds = clock.now().getTime() / 1000;
  const signer = LocalTokenSigner.generate('ticket-1');

  const reader = async (...signers: LocalTokenSigner[]) =>
    new SignedTokenReader(
      (await Promise.all(signers.map((one) => one.publicKeys()))).flat(),
    );

  it('signs claims that a reader with the published key reads offline', async () => {
    const token = await signer.sign({ sub: 'order-1', exp: seconds + 60 });

    expect((await reader(signer)).read(token, clock.now())).toMatchObject({
      sub: 'order-1',
    });
    expect(
      JSON.parse(Buffer.from(token.split('.')[0], 'base64url').toString()),
    ).toEqual({
      alg: 'ES256',
      typ: 'JWT',
      kid: 'ticket-1',
    });
  });

  it('publishes a public JWK without the private part', async () => {
    const [jwk] = await signer.publicKeys();

    expect(jwk).toMatchObject({ kid: 'ticket-1', alg: 'ES256', crv: 'P-256' });
    expect(jwk).not.toHaveProperty('d');
  });

  it('keeps the key through its JWK', async () => {
    const restored = LocalTokenSigner.fromJwk(signer.toJwk());

    expect(
      (await reader(signer)).read(
        await restored.sign({ sub: 'a' }),
        clock.now(),
      ),
    ).toMatchObject({ sub: 'a' });
  });

  it('refuses a JWK without a kid or of another curve', () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-384' });
    const p384 = { ...privateKey.export({ format: 'jwk' }), kid: 'k' };
    const noKid = { ...JSON.parse(signer.toJwk()), kid: '' };

    expect(() => LocalTokenSigner.fromJwk(JSON.stringify(p384))).toThrow(
      'P-256',
    );
    expect(() => LocalTokenSigner.fromJwk(JSON.stringify(noKid))).toThrow(
      'kid',
    );
  });

  it.each([
    ['expired', { exp: seconds }],
    ['not yet valid', { nbf: seconds + 1 }],
    ['with a non-numeric expiry', { exp: 'later' }],
  ])('reads nothing from a token %s', async (_case, claims) => {
    const token = await signer.sign(claims);

    expect((await reader(signer)).read(token, clock.now())).toBeNull();
  });

  it('reads nothing from a forged, altered, unknown or malformed token', async () => {
    const other = LocalTokenSigner.generate('ticket-1');
    const stranger = LocalTokenSigner.generate('ticket-2');
    const token = await signer.sign({ sub: 'order-1' });
    const [header, , signature] = token.split('.');
    const altered = `${header}.${Buffer.from('{"sub":"order-2"}').toString('base64url')}.${signature}`;
    const known = await reader(signer);

    expect(
      known.read(await other.sign({ sub: 'order-1' }), clock.now()),
    ).toBeNull();
    expect(
      known.read(await stranger.sign({ sub: 'order-1' }), clock.now()),
    ).toBeNull();
    expect(known.read(altered, clock.now())).toBeNull();
    expect(known.read('not-a-token', clock.now())).toBeNull();
  });

  it('converts DER signatures of every length to r || s', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', {
      namedCurve: 'P-256',
    });
    for (let round = 0; round < 64; round += 1) {
      const input = Buffer.from(`message ${round}`);
      const der = sign('sha256', input, {
        key: privateKey,
        dsaEncoding: 'der',
      });
      const raw = TokenSigner.p1363FromDer(der);

      expect(raw).toHaveLength(64);
      expect(
        verify(
          'sha256',
          input,
          { key: publicKey, dsaEncoding: 'ieee-p1363' },
          raw,
        ),
      ).toBe(true);
    }
  });

  it.each([
    ['empty', Buffer.alloc(0)],
    ['not a sequence', Buffer.from([0x04, 0x02, 0x02, 0x00])],
    ['one integer', Buffer.from([0x30, 0x03, 0x02, 0x01, 0x05])],
    [
      'trailing bytes',
      Buffer.from([0x30, 0x06, 0x02, 0x01, 0x05, 0x02, 0x01, 0x06, 0x00]),
    ],
    [
      'an integer too long',
      Buffer.concat([
        Buffer.from([0x30, 0x24, 0x02, 0x21, 0x01]),
        Buffer.alloc(32, 1),
        Buffer.from([0x02, 0x01, 0x01]),
      ]),
    ],
  ])('refuses a DER signature that is %s', (_case, der) => {
    expect(() => TokenSigner.p1363FromDer(der)).toThrow(
      expect.objectContaining({ code: KeysErrorCode.MalformedSignature }),
    );
  });
});
