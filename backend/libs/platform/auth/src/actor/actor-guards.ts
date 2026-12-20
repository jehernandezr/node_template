import { AuthMethodReference } from '@contracts/identity';
import { ActorType } from '@platform/observability';
import type {
  Actor,
  CustomerActor,
  ServiceAccountActor,
  SystemActor,
  UserActor,
} from './actor.ts';

/** Type narrowing of the `Actor` by its `kind`. */
export class ActorGuards {
  /**
   * Tells whether the actor is a signed-in user.
   * @param actor Actor to check.
   * @returns `true` for a user.
   */
  static isUser(actor: Actor): actor is UserActor {
    return actor.kind === ActorType.User;
  }

  /**
   * Tells whether the actor is a service account with an API key.
   * @param actor Actor to check.
   * @returns `true` for a service account.
   */
  static isServiceAccount(actor: Actor): actor is ServiceAccountActor {
    return actor.kind === ActorType.ServiceAccount;
  }

  /**
   * Tells whether the actor is the system itself, such as a job.
   * @param actor Actor to check.
   * @returns `true` for the system.
   */
  static isSystem(actor: Actor): actor is SystemActor {
    return actor.kind === ActorType.System;
  }

  /**
   * Tells whether the actor is a customer of a tenant's business.
   * @param actor Actor to check.
   * @returns `true` for a customer.
   */
  static isCustomer(actor: Actor): actor is CustomerActor {
    return actor.kind === ActorType.Customer;
  }

  /**
   * Tells whether the actor is a guest: a customer session opened to buy without an account.
   * @param actor Actor to check.
   * @returns `true` for a guest.
   */
  static isGuest(actor: Actor): actor is CustomerActor {
    return (
      ActorGuards.isCustomer(actor) &&
      actor.authMethods.includes(AuthMethodReference.Guest)
    );
  }
}
