import { FailureKind, PlatformError } from '@platform/kernel';
import { HoldsErrorCode } from './holds-error-code.enum.ts';

/** Error of `@platform/holds`. None is worth retrying as is: the buyer chooses other units. */
export class HoldsError extends PlatformError {
  override readonly code: HoldsErrorCode;

  private constructor(code: HoldsErrorCode, message: string) {
    super(message, { failureKind: FailureKind.Permanent, retryable: false });
    this.code = code;
  }

  /**
   * The hold request breaks a limit.
   * @param reason Which limit.
   * @returns The error.
   */
  static invalidHold(reason: string): HoldsError {
    return new HoldsError(
      HoldsErrorCode.InvalidHold,
      `invalid hold: ${reason}`,
    );
  }

  /**
   * Another holder has some of the units.
   * @param resource The resource, such as a showtime.
   * @param units The units held by someone else.
   * @returns The error.
   */
  static unitHeld(resource: string, units: readonly string[]): HoldsError {
    return new HoldsError(
      HoldsErrorCode.UnitHeld,
      `${resource}: held by another buyer: ${units.join(', ')}`,
    );
  }

  /**
   * Some units are already confirmed for an owner.
   * @param resource The resource.
   * @param units The units already taken.
   * @returns The error.
   */
  static unitTaken(resource: string, units: readonly string[]): HoldsError {
    return new HoldsError(
      HoldsErrorCode.UnitTaken,
      `${resource}: already taken: ${units.join(', ')}`,
    );
  }

  /**
   * The holder no longer holds every unit it confirms.
   * @param resource The resource.
   * @param units The units it lost.
   * @returns The error.
   */
  static holdExpired(resource: string, units: readonly string[]): HoldsError {
    return new HoldsError(
      HoldsErrorCode.HoldExpired,
      `${resource}: the hold ran out for ${units.join(', ')}`,
    );
  }
}
