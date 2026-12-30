import { AccessKind, type AccessRequirement } from '@contracts/platform';
import { AuthMethodReference } from '@contracts/identity';
import type { Actor } from '../actor/actor.ts';
import { ActorGuards } from '../actor/actor-guards.ts';
import type { AccessGrant } from './access-grant.ts';
import type { CustomerGrant } from './customer-grant.ts';

/** Result of evaluating the `AccessRequirement` of a route. */
export enum AccessOutcome {
  Allowed = 'allowed',
  /** A permission or a role is missing: `PLATFORM.AUTH.FORBIDDEN`. */
  Forbidden = 'forbidden',
  /** The tenant plan does not include a feature: `PLATFORM.ACCESS.FEATURE_NOT_INCLUDED`. */
  FeatureNotIncluded = 'feature_not_included',
  /** A route flag is disabled for the user: `PLATFORM.ACCESS.FLAG_DISABLED`. */
  FlagDisabled = 'flag_disabled',
  /** A recent second factor is missing: `IDENTITY.MFA.STEP_UP_REQUIRED`. */
  StepUpRequired = 'step_up_required',
}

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

/** Decision of the access evaluator. `Forbidden`, `FeatureNotIncluded` and `StepUpRequired` state what was missing, without user data. */
export type AccessDecision =
  | { readonly outcome: AccessOutcome.Allowed }
  | {
      readonly outcome: AccessOutcome.Forbidden;
      /** Permissions or platform roles the actor does not have. */
      readonly missing: readonly string[];
    }
  | {
      readonly outcome: AccessOutcome.FeatureNotIncluded;
      /** Plan features the tenant does not have. */
      readonly missing: readonly string[];
    }
  | { readonly outcome: AccessOutcome.FlagDisabled }
  | { readonly outcome: AccessOutcome.StepUpRequired };

/**
 * Applies the `AccessRequirement` of a route to an actor, without state and without I/O.
 *
 * - Public route: `Allowed`.
 * - `SystemActor`: `Forbidden` on any authenticated route.
 * - Customer route: only a customer actor passes, a guest only where the route takes `guests`, and its
 *   `customerGrant` has all the route's `permissions`.
 * - `flags`: the grant has all of them on; otherwise, `FlagDisabled`. It is evaluated first because a disabled flag
 *   makes the route not exist for the user, whether or not they have permissions.
 * - `permissions`: the grant has all of them (`missing` lists the missing ones).
 * - `platformRoles`: the grant has at least one. A `ServiceAccountActor` never satisfies it.
 * - `features`: the tenant plan includes all of them; otherwise, `FeatureNotIncluded` with the missing ones.
 * - `mfaMaxAgeMinutes`: the actor is a user whose `authMethods` includes some method other than `Password` and `now - authTime` fits in the window. A `ServiceAccountActor` never satisfies it and gets `Forbidden`.
 * - With several failures `Forbidden` wins over `FeatureNotIncluded` and that one over `StepUpRequired`.
 */
export class AccessEvaluator {
  /**
   * Decides whether an actor's grant satisfies a route's permissions, plan features and recent MFA.
   * @param evaluation Route requirements and the actor's grant.
   * @returns The decision with what is missing.
   */
  evaluate(evaluation: AccessEvaluation): AccessDecision {
    const { requirement, actor, grant, now } = evaluation;
    if (requirement.kind === AccessKind.Public) {
      return { outcome: AccessOutcome.Allowed };
    }
    if (
      (requirement.kind === AccessKind.Customer) !==
      ActorGuards.isCustomer(actor)
    ) {
      return { outcome: AccessOutcome.Forbidden, missing: [] };
    }
    if (requirement.kind === AccessKind.Customer) {
      if (ActorGuards.isGuest(actor) && requirement.guests !== true) {
        return { outcome: AccessOutcome.Forbidden, missing: [] };
      }
      const missing = AccessEvaluator.lacking(
        requirement.permissions,
        evaluation.customerGrant?.permissions ?? [],
      );
      return missing.length > 0
        ? { outcome: AccessOutcome.Forbidden, missing }
        : { outcome: AccessOutcome.Allowed };
    }
    if (ActorGuards.isSystem(actor)) {
      return {
        outcome: AccessOutcome.Forbidden,
        missing: [
          ...(requirement.permissions ?? []),
          ...(requirement.platformRoles ?? []),
        ],
      };
    }
    if (AccessEvaluator.lacking(requirement.flags, grant.flags).length > 0) {
      return { outcome: AccessOutcome.FlagDisabled };
    }

    const missing = [
      ...AccessEvaluator.lacking(requirement.permissions, grant.permissions),
      ...AccessEvaluator.missingRoles(requirement, actor, grant),
    ];
    if (missing.length > 0) {
      return { outcome: AccessOutcome.Forbidden, missing };
    }

    const missingFeatures = AccessEvaluator.lacking(
      requirement.features,
      grant.features,
    );
    if (missingFeatures.length > 0) {
      return {
        outcome: AccessOutcome.FeatureNotIncluded,
        missing: missingFeatures,
      };
    }

    return AccessEvaluator.secondFactor(requirement, actor, now);
  }

  private static lacking(
    required: readonly string[] | undefined,
    owned: readonly string[],
  ): string[] {
    const available = new Set<string>(owned);
    return (required ?? []).filter((value) => !available.has(value));
  }

  private static missingRoles(
    requirement: AccessRequirement,
    actor: Actor,
    grant: AccessGrant,
  ): readonly string[] {
    const requiredRoles = requirement.platformRoles ?? [];
    if (requiredRoles.length === 0) {
      return [];
    }
    const ownedRoles = new Set<string>(grant.platformRoles);
    const satisfied =
      ActorGuards.isUser(actor) &&
      requiredRoles.some((role) => ownedRoles.has(role));
    return satisfied ? [] : requiredRoles;
  }

  private static secondFactor(
    requirement: AccessRequirement,
    actor: Actor,
    now: Date,
  ): AccessDecision {
    if (requirement.mfaMaxAgeMinutes === undefined) {
      return { outcome: AccessOutcome.Allowed };
    }
    if (!ActorGuards.isUser(actor)) {
      return { outcome: AccessOutcome.Forbidden, missing: [] };
    }
    const hasSecondFactor = actor.authMethods.some(
      (method) => method !== AuthMethodReference.Password,
    );
    const ageSeconds = now.getTime() / 1000 - actor.authTime;
    const withinWindow = ageSeconds <= requirement.mfaMaxAgeMinutes * 60;
    return hasSecondFactor && withinWindow
      ? { outcome: AccessOutcome.Allowed }
      : { outcome: AccessOutcome.StepUpRequired };
  }
}
