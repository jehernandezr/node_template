import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { WebhooksSettings } from '../../../webhooks.settings.ts';
import { SecretBox } from '../ports/secret-box.ts';

/**
 * AES-256-GCM with `WEBHOOKS_DATA_KEY` and the endpoint id as associated data: `v1.<iv>.<tag>.<ciphertext>` in
 * base64url.
 */
@Injectable()
export class AesGcmSecretBox extends SecretBox {
  private static readonly IV_BYTES = 12;
  private static readonly VERSION = 'v1';
  private readonly key: Buffer;

  /** The configuration key is text; its SHA-256 gives the 32 bytes AES-256 requires. */
  constructor(settings: WebhooksSettings) {
    super();
    this.key = createHash('sha256')
      .update(settings.values.WEBHOOKS_DATA_KEY.reveal())
      .digest();
  }

  override seal(plain: string, owner: string): string {
    const iv = randomBytes(AesGcmSecretBox.IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(owner, 'utf8'));
    const encrypted = Buffer.concat([
      cipher.update(plain, 'utf8'),
      cipher.final(),
    ]);
    return [
      AesGcmSecretBox.VERSION,
      ...[iv, cipher.getAuthTag(), encrypted].map((part) =>
        part.toString('base64url'),
      ),
    ].join('.');
  }

  override open(sealed: string, owner: string): string {
    const [version, ...parts] = sealed.split('.');
    const [iv, tag, encrypted] = parts.map((part) =>
      Buffer.from(part, 'base64url'),
    );
    if (
      version !== AesGcmSecretBox.VERSION ||
      parts.length !== 3 ||
      iv === undefined ||
      tag === undefined ||
      encrypted === undefined
    ) {
      throw new Error('Malformed sealed secret');
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAAD(Buffer.from(owner, 'utf8'));
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString('utf8');
  }
}
