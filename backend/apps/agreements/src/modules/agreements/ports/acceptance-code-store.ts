import type { UserRef } from '@contracts/platform';
import type { AcceptanceCode } from '../domain/acceptance-code.ts';

/** The acceptance codes of a person, in the shard of their home tenant. */
export abstract class AcceptanceCodeStore {
  /**
   * The store routed to the person.
   * @param user Person and home tenant.
   * @returns The store.
   */
  abstract forUser(user: UserRef): this;

  /**
   * Stores a new code.
   * @param code The code.
   */
  abstract add(code: AcceptanceCode): Promise<void>;

  /**
   * Finds a code of the person by its id.
   * @param codeId Code id.
   * @returns The code, or `null`.
   */
  abstract find(codeId: string): Promise<AcceptanceCode | null>;

  /**
   * Writes the tries and the use of a code.
   * @param code The code after a try.
   */
  abstract save(code: AcceptanceCode): Promise<void>;
}
