import { AuthenticationError } from '../errors/authentication.error.ts';
import type { Actor, CustomerActor } from './actor.ts';
import { ActorGuards } from './actor-guards.ts';

/** The customer behind a route of a business's customers: staff, API keys and the system are not customers. */
export class ActingCustomer {
  /**
   * The customer actor of the route.
   * @param actor Actor of the request.
   * @returns The customer actor.
   * @throws AuthenticationError `PLATFORM.AUTH.UNAUTHENTICATED` if the actor is not a customer.
   */
  static of(actor: Actor | null): CustomerActor {
    if (actor === null || !ActorGuards.isCustomer(actor)) {
      throw AuthenticationError.unauthenticated(
        'a customer session is required',
      );
    }
    return actor;
  }
}
