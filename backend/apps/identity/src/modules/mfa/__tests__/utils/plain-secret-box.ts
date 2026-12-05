import { SecretBox } from '../../domain/ports/secret-box.js';

/** `SecretBox` that keeps the secret as base64 after its owner: the tests only need to read back what they stored. */
export class PlainSecretBox extends SecretBox {
  override seal(plain: Buffer, owner: string): string {
    return `${owner}:${plain.toString('base64')}`;
  }

  override open(sealed: string, owner: string): Buffer {
    const prefix = `${owner}:`;
    if (!sealed.startsWith(prefix)) {
      throw new Error('Sealed for another owner');
    }
    return Buffer.from(sealed.slice(prefix.length), 'base64');
  }
}
