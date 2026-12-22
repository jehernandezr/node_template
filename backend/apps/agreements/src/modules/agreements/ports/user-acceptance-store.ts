import type { UserRef } from '@contracts/platform';
import { AcceptanceStore } from './acceptance-store.ts';

/** The acceptances of a person, in the shard of their home tenant. */
export abstract class UserAcceptanceStore extends AcceptanceStore {
  /**
   * The store routed to the person.
   * @param user Person and home tenant.
   * @returns The store.
   */
  abstract forUser(user: UserRef): this;
}
