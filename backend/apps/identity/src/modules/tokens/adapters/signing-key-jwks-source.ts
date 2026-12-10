import type { KeyObject } from 'node:crypto';
import { JwksKeySource } from '@platform/auth';
import { SigningKeyProvider } from '../application/signing-key-provider.ts';

/** Identity verifies its own tokens with its keys, without downloading its JWKS over HTTP. */
export class SigningKeyJwksSource extends JwksKeySource {
  constructor(private readonly keys: SigningKeyProvider) {
    super();
  }

  override async keyFor(kid: string): Promise<KeyObject | null> {
    return this.keys.ring().find(kid)?.publicKey ?? null;
  }
}
