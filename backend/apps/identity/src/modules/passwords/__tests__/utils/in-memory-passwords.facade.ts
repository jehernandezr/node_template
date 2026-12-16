import { constantTimeEquals } from '../../../../shared/utils/constant-time.ts';
import type { UserRef } from '../../../../shared/types/user-ref.type.ts';
import { PasswordsFacade } from '../../application/passwords.facade.ts';
import type { PasswordCheck } from '../../domain/password-check.ts';

/** Passwords in memory, in the clear: for tests only. Its hash is the password behind a `plain:` prefix. */
export class InMemoryPasswordsFacade extends PasswordsFacade {
  private static readonly PLAIN = 'plain:';
  /** How many times it verified without a user, to check that it compares all the same. */
  unknownUserChecks = 0;
  /** Accepts everything except the passwords in this list. */
  readonly rejected = new Set<string>();
  private readonly passwords = new Map<string, string>();

  override async verify(
    ref: UserRef | undefined,
    password: string,
  ): Promise<boolean> {
    if (ref === undefined) {
      this.unknownUserChecks += 1;
      return false;
    }
    const stored = this.passwords.get(ref.userId);
    return stored !== undefined && constantTimeEquals(stored, password);
  }

  override async setInitial(ref: UserRef, password: string): Promise<void> {
    this.passwords.set(ref.userId, password);
  }

  override async assertAcceptable(password: string): Promise<void> {
    if (this.rejected.has(password)) {
      throw new Error('Password rejected');
    }
  }

  override async forget(ref: UserRef): Promise<void> {
    this.passwords.delete(ref.userId);
  }

  override async hash(password: string): Promise<string> {
    return `${InMemoryPasswordsFacade.PLAIN}${password}`;
  }

  override async check(
    password: string,
    hash: string | undefined,
  ): Promise<PasswordCheck> {
    if (hash === undefined) {
      this.unknownUserChecks += 1;
      return { matches: false };
    }
    return {
      matches: constantTimeEquals(
        hash,
        `${InMemoryPasswordsFacade.PLAIN}${password}`,
      ),
    };
  }
}
