import { createSecretKey, generateKeyPairSync } from 'node:crypto';
import { IntegrationErrorCode } from '../errors/integration-error-code.enum.ts';
import { JwsAlgorithm } from '../signing/jws-algorithm.enum.ts';
import type { JwsKey } from '../signing/jws-key.ts';
import { Jws } from '../signing/jws.ts';

const ec = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const secret = createSecretKey(Buffer.alloc(32, 7));

const pairs: readonly [JwsAlgorithm, JwsKey, JwsKey][] = [
  [
    JwsAlgorithm.Es256,
    { keyId: 'ec', algorithm: JwsAlgorithm.Es256, key: ec.privateKey },
    { keyId: 'ec', algorithm: JwsAlgorithm.Es256, key: ec.publicKey },
  ],
  [
    JwsAlgorithm.Ps256,
    { keyId: 'ps', algorithm: JwsAlgorithm.Ps256, key: rsa.privateKey },
    { keyId: 'ps', algorithm: JwsAlgorithm.Ps256, key: rsa.publicKey },
  ],
  [
    JwsAlgorithm.Rs256,
    { keyId: 'rs', algorithm: JwsAlgorithm.Rs256, key: rsa.privateKey },
    { keyId: 'rs', algorithm: JwsAlgorithm.Rs256, key: rsa.publicKey },
  ],
  [
    JwsAlgorithm.Hs256,
    { keyId: 'hs', algorithm: JwsAlgorithm.Hs256, key: secret },
    { keyId: 'hs', algorithm: JwsAlgorithm.Hs256, key: secret },
  ],
];

const payload = new TextEncoder().encode('{"transfer":"T-1","amount":1000}');

describe('Jws', () => {
  it.each(pairs)('signs and verifies with %s', (_alg, signing, verifying) => {
    const token = Jws.sign(payload, signing, { header: { typ: 'JOSE' } });

    const verified = Jws.verify(token, [verifying]);

    expect(Buffer.from(verified.payload)).toEqual(Buffer.from(payload));
    expect(verified.keyId).toBe(signing.keyId);
    expect(verified.header['typ']).toBe('JOSE');
  });

  it('verifies a detached signature only against the body it was made for', () => {
    const [, signing, verifying] = pairs[0] ?? [];
    if (signing === undefined || verifying === undefined) {
      throw new Error('no pair');
    }
    const token = Jws.sign(payload, signing, { detached: true });

    expect(token.split('.')[1]).toBe('');
    expect(Jws.verify(token, [verifying], payload).keyId).toBe('ec');
    expect(() =>
      Jws.verify(token, [verifying], new TextEncoder().encode('tampered')),
    ).toThrow(
      expect.objectContaining({ code: IntegrationErrorCode.InvalidSignature }),
    );
  });

  it('refuses an unknown key, an algorithm the key was not registered with and a tampered payload', () => {
    const rs = pairs[2];
    const hs = pairs[3];
    if (rs === undefined || hs === undefined) {
      throw new Error('no pair');
    }
    const token = Jws.sign(payload, rs[1]);
    const [header, , signature] = token.split('.');
    const tampered = `${header}.${Buffer.from('{"amount":9}').toString('base64url')}.${signature}`;

    for (const [candidate, keys] of [
      [token, [hs[2]]],
      [token, [{ ...rs[2], algorithm: JwsAlgorithm.Ps256 }]],
      [tampered, [rs[2]]],
      ['not.a-token', [rs[2]]],
    ] as const) {
      expect(() => Jws.verify(candidate, keys)).toThrow(
        expect.objectContaining({
          code: IntegrationErrorCode.InvalidSignature,
        }),
      );
    }
  });
});
