import type { CustomerPhoneCodePurpose } from '../../../shared/enums/customer-phone-code-purpose.enum.ts';
import type { PendingPhoneCode } from '../domain/pending-phone-code.ts';

/**
 * Codes sent by SMS to customers, with atomic attempts and single use: two replicas cannot count the same attempt
 * twice or accept the same code twice. A new code under the same key replaces the previous one.
 */
export abstract class CustomerPhoneCodes {
  /**
   * Stores a code, replacing the one under the same key, with its attempts back to zero.
   * @param purpose What the code is for.
   * @param key Who waits for it: the customer, or the business and phone of a sign-in.
   * @param code The pending code.
   * @param ttlMs How long it lives.
   */
  abstract issue(
    purpose: CustomerPhoneCodePurpose,
    key: string,
    code: PendingPhoneCode,
    ttlMs: number,
  ): Promise<void>;

  /**
   * Reads a live code.
   * @param purpose What the code is for.
   * @param key Who waits for it.
   * @returns The code, or `null`.
   */
  abstract find(
    purpose: CustomerPhoneCodePurpose,
    key: string,
  ): Promise<PendingPhoneCode | null>;

  /**
   * Adds an attempt and returns how many there are.
   * @param purpose What the code is for.
   * @param key Who waits for it.
   * @returns The attempts so far.
   */
  abstract attempt(
    purpose: CustomerPhoneCodePurpose,
    key: string,
  ): Promise<number>;

  /**
   * Consumes the code; returns `false` if it was already used or does not exist.
   * @param purpose What the code is for.
   * @param key Who waits for it.
   * @returns Whether it was consumed now.
   */
  abstract consume(
    purpose: CustomerPhoneCodePurpose,
    key: string,
  ): Promise<boolean>;

  /**
   * Adds a code requested in its window and returns how many there are.
   * @param purpose What the code is for.
   * @param key Who asks for it.
   * @param windowMs Length of the window.
   * @returns The codes requested in the window.
   */
  abstract countRequest(
    purpose: CustomerPhoneCodePurpose,
    key: string,
    windowMs: number,
  ): Promise<number>;
}
