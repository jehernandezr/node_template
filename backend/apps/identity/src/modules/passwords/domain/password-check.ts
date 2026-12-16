/** Result of checking a password against a hash kept outside `passwords`. */
export interface PasswordCheck {
  readonly matches: boolean;
  /** When the password matches a hash with old parameters, the hash to store in its place. */
  readonly rehashed?: string;
}
