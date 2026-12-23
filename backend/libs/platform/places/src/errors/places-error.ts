import { FailureKind, PlatformError } from '@platform/kernel';
import { PlacesErrorCode } from './places-error-code.enum.ts';

/** Error of `@platform/places`. The caller fixes its input; nothing is retried. */
export class PlacesError extends PlatformError {
  override readonly code: PlacesErrorCode;

  private constructor(code: PlacesErrorCode, message: string) {
    super(message, { failureKind: FailureKind.Permanent, retryable: false });
    this.code = code;
  }

  /**
   * A place or a search breaks a rule.
   * @param reason Which rule.
   * @returns The error.
   */
  static invalidPlace(reason: string): PlacesError {
    return new PlacesError(
      PlacesErrorCode.InvalidPlace,
      `invalid place: ${reason}`,
    );
  }

  /**
   * The zone is not an IANA name the runtime knows.
   * @param timeZone The zone given.
   * @returns The error.
   */
  static unknownTimeZone(timeZone: string): PlacesError {
    return new PlacesError(
      PlacesErrorCode.UnknownTimeZone,
      `unknown time zone ${timeZone}`,
    );
  }

  /**
   * A wall-clock date or time is malformed.
   * @param value What was given.
   * @returns The error.
   */
  static invalidLocalTime(value: string): PlacesError {
    return new PlacesError(
      PlacesErrorCode.InvalidLocalTime,
      `invalid local date or time ${value}`,
    );
  }
}
