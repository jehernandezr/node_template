import { randomBytes } from 'node:crypto';

/**
 * Fresh values of the SMOKE_ACCOUNT secret that the deploy job writes before identity's seed (ADR 0043): the SES
 * mailbox simulator address, a random password and a random TOTP secret in unpadded Base32.
 */
export class SmokeAccountGenerator {
  static EMAIL = 'success@simulator.amazonses.com';
  static #BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  static #PASSWORD_BYTES = 24;
  static #TOTP_SECRET_BYTES = 20;

  #random;

  /**
   * @param {(size: number) => Uint8Array} [random] Source of random bytes.
   */
  constructor(random = randomBytes) {
    this.#random = random;
  }

  /**
   * One new account.
   * @returns {{ email: string, password: string, totpSecret: string }} The JSON form identity's seed and the deploy-smoke suite read.
   */
  generate() {
    return {
      email: SmokeAccountGenerator.EMAIL,
      password: Buffer.from(
        this.#random(SmokeAccountGenerator.#PASSWORD_BYTES),
      ).toString('base64url'),
      totpSecret: SmokeAccountGenerator.#base32(
        this.#random(SmokeAccountGenerator.#TOTP_SECRET_BYTES),
      ),
    };
  }

  static #base32(bytes) {
    let bits = 0;
    let value = 0;
    let output = '';
    for (const byte of bytes) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        output += SmokeAccountGenerator.#BASE32[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      output += SmokeAccountGenerator.#BASE32[(value << (5 - bits)) & 31];
    }
    return output;
  }
}
