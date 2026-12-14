import type { Clock } from '@platform/kernel';
import { TotpAlgorithm } from '../../../modules/mfa/application/totp-algorithm.ts';

/** The test authenticator app: computes the current TOTP code from the base32 secret. */
export class TotpCodes {
  private static readonly ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  private readonly algorithm = new TotpAlgorithm();

  /** @param clock Time the app reads the code at: the clock of the identity under test. */
  constructor(private readonly clock: Clock) {}

  /**
   * The code the app shows now.
   * @param base32Secret Secret of the factor, in base32.
   * @returns The six digit code.
   */
  current(base32Secret: string): string {
    return this.algorithm.code(
      TotpCodes.decode(base32Secret),
      this.algorithm.step(this.clock.now().getTime()),
    );
  }

  /** The code of the next step: one different from the current one that is still within the window. */
  next(base32Secret: string): string {
    return this.algorithm.code(
      TotpCodes.decode(base32Secret),
      this.algorithm.step(this.clock.now().getTime()) + 1,
    );
  }

  private static decode(text: string): Buffer {
    let bits = 0;
    let value = 0;
    const bytes: number[] = [];
    for (const char of text) {
      value = (value << 5) | TotpCodes.ALPHABET.indexOf(char);
      bits += 5;
      if (bits >= 8) {
        bytes.push((value >>> (bits - 8)) & 0xff);
        bits -= 8;
      }
    }
    return Buffer.from(bytes);
  }
}
