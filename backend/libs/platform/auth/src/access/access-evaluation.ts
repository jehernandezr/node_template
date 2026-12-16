import type { AccessRequirement } from '@contracts/platform';
import type { Actor } from '../actor/actor.ts';
import type { AccessGrant } from './access-grant.ts';
import type { CustomerGrant } from './customer-grant.ts';

/** Input of `AccessEvaluator.evaluate`. */
export interface AccessEvaluation {
  readonly requirement: AccessRequirement;
  readonly actor: Actor;
  /** For a `ServiceAccountActor` it is the grant the caller builds with the permissions of its API key. */
  readonly grant: AccessGrant;
  /** Permissions of a customer actor, resolved only when the customer route requires some. */
  readonly customerGrant?: CustomerGrant;
  /** Instant of the evaluation, from `Clock`. */
  readonly now: Date;
}
