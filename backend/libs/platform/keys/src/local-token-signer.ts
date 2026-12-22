import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign,
} from 'node:crypto';
import type { JsonWebKey, KeyObject } from 'node:crypto';
import { TokenSigner } from './token-signer.ts';

/**
 * Signs with a P-256 private key held in the process: the emulator, the tests, or a service that keeps the key in
 * its own secret. In AWS, `KmsTokenSigner` keeps the key inside KMS instead.
 */
export class LocalTokenSigner extends TokenSigner {
  private constructor(
    private readonly kid: string,
    private readonly privateKey: KeyObject,
  ) {
    super();
  }

  /**
   * Reads a private P-256 JWK with its `kid`, as a secret holds it.
   * @param json The JWK as JSON.
   * @returns The signer.
   * @throws Error at start-up if the JSON is not a private P-256 JWK with a `kid`.
   */
  static fromJwk(json: string): LocalTokenSigner {
    const jwk = JSON.parse(json) as JsonWebKey & { kid?: unknown };
    if (typeof jwk.kid !== 'string' || jwk.kid.length === 0) {
      throw new Error('the signing JWK needs a kid');
    }
    const key = createPrivateKey({ key: jwk, format: 'jwk' });
    if (key.asymmetricKeyDetails?.namedCurve !== 'prime256v1') {
      throw new Error('the signing JWK is not a P-256 key');
    }
    return new LocalTokenSigner(jwk.kid, key);
  }

  /**
   * Generates a fresh P-256 key, for tests and for writing a new secret.
   * @param kid Key id written in each token.
   * @returns The signer.
   */
  static generate(kid: string): LocalTokenSigner {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    return new LocalTokenSigner(kid, privateKey);
  }

  /**
   * The private key as a JWK with its `kid`, to store it as a secret.
   * @returns The JWK as JSON.
   */
  toJwk(): string {
    return JSON.stringify({
      ...this.privateKey.export({ format: 'jwk' }),
      kid: this.kid,
    });
  }

  protected override keyId(): Promise<string> {
    return Promise.resolve(this.kid);
  }

  protected override signBytes(input: Buffer): Promise<Buffer> {
    return Promise.resolve(
      sign('sha256', input, {
        key: this.privateKey,
        dsaEncoding: 'ieee-p1363',
      }),
    );
  }

  protected override publicKey(): Promise<KeyObject> {
    return Promise.resolve(createPublicKey(this.privateKey));
  }
}
