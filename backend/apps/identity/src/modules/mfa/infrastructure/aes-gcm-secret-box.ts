import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { IdentitySettings } from '../../../config/identity-settings.js';
import { SecretBox } from '../domain/secret-box.js';

/**
 * AES-256-GCM with `IDENTITY_DATA_KEY` and the owner as associated data: `v2.<iv>.<tag>.<ciphertext>` in base64url. A
 * secret sealed before the owner was bound (`<iv>.<tag>.<ciphertext>`) still opens without it.
 */
@Injectable()
export class AesGcmSecretBox extends SecretBox {
  private static readonly IV_BYTES = 12;
  private static readonly BOUND = 'v2';
  private readonly key: Buffer;

  /**
   * The configuration key is text; its SHA-256 gives the 32 bytes AES-256 requires.
   */
  constructor(settings: IdentitySettings) {
    super();
    this.key = createHash('sha256')
      .update(settings.values.IDENTITY_DATA_KEY.reveal())
      .digest();
  }

  override seal(plain: Buffer, owner: string): string {
    const iv = randomBytes(AesGcmSecretBox.IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(owner, 'utf8'));
    const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
    return [
      AesGcmSecretBox.BOUND,
      ...[iv, cipher.getAuthTag(), encrypted].map((part) =>
        part.toString('base64url'),
      ),
    ].join('.');
  }

  override open(sealed: string, owner: string): Buffer {
    const parts = sealed.split('.');
    const bound = parts[0] === AesGcmSecretBox.BOUND;
    const [iv, tag, encrypted] = (bound ? parts.slice(1) : parts).map((part) =>
      Buffer.from(part, 'base64url'),
    );
    if (iv === undefined || tag === undefined || encrypted === undefined) {
      throw new Error('Malformed sealed secret');
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    if (bound) {
      decipher.setAAD(Buffer.from(owner, 'utf8'));
    }
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(encrypted), decipher.final()]);
  }
}
