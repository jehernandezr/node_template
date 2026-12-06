import { createHmac } from 'node:crypto';
import { constantTimeEquals } from '../utils/constant-time.ts';
import { SecretHasher } from './secret-hasher.ts';

/** `SecretHasher` with HMAC-SHA256 and a service key (`IDENTITY_TOKEN_PEPPER`). */
export class HmacSecretHasher extends SecretHasher {
  constructor(private readonly key: string) {
    super();
  }

  override digest(value: string | Uint8Array): string {
    return createHmac('sha256', this.key).update(value).digest('base64url');
  }

  override matches(value: string | Uint8Array, digest: string): boolean {
    return constantTimeEquals(this.digest(value), digest);
  }
}
