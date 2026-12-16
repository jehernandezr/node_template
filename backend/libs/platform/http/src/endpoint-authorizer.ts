import { AccessKind, type RouteDefinition } from '@contracts/platform';
import {
  AccessEvaluator,
  AccessOutcome,
  AccessResolver,
  ActorGuards,
  CustomerAccessResolver,
  type AccessGrant,
  type Actor,
  type CustomerGrant,
} from '@platform/auth';
import type { Clock } from '@platform/kernel';
import { HttpProblemError } from './http-problem.error.ts';

/** Applies the route's access requirement to the actor, with the grant matching its type. */
export class EndpointAuthorizer {
  constructor(
    private readonly resolver: AccessResolver,
    private readonly customers: CustomerAccessResolver,
    private readonly evaluator: AccessEvaluator,
    private readonly clock: Clock,
  ) {}

  /**
   * Checks the actor's permissions, plan features and recent MFA against the route; a customer's permissions come
   * from its business.
   * @param route Route definition.
   * @param actor Actor of the request.
   * @throws HttpProblemError (`PLATFORM.AUTH.FORBIDDEN`, `PLATFORM.ACCESS.FEATURE_NOT_INCLUDED`,
   * `PLATFORM.ACCESS.FLAG_DISABLED` or `IDENTITY.MFA.STEP_UP_REQUIRED`).
   */
  async authorize(route: RouteDefinition, actor: Actor): Promise<void> {
    if (route.access.kind === AccessKind.Public) {
      return;
    }
    const grant = await this.grantFor(route, actor);
    const customerGrant = await this.customerGrantFor(route, actor);
    const decision = this.evaluator.evaluate({
      requirement: route.access,
      actor,
      grant,
      ...(customerGrant === null ? {} : { customerGrant }),
      now: this.clock.now(),
    });
    switch (decision.outcome) {
      case AccessOutcome.Allowed:
        return;
      case AccessOutcome.Forbidden:
        throw HttpProblemError.forbidden(decision.missing);
      case AccessOutcome.FeatureNotIncluded:
        throw HttpProblemError.featureNotIncluded(decision.missing);
      case AccessOutcome.FlagDisabled:
        throw HttpProblemError.flagDisabled();
      case AccessOutcome.StepUpRequired:
        throw HttpProblemError.stepUpRequired();
    }
  }

  /**
   * A user brings their tenant's grant only if the route requires permissions, roles, features or flags. A
   * service account has no grant of its own for plan or flags, so it does not satisfy routes that require them.
   */
  private async grantFor(
    route: RouteDefinition,
    actor: Actor,
  ): Promise<AccessGrant> {
    if (ActorGuards.isUser(actor)) {
      const { permissions, platformRoles, features, flags } = route.access;
      const needsGrant = [permissions, platformRoles, features, flags].some(
        (required) => (required?.length ?? 0) > 0,
      );
      if (!needsGrant) {
        return EndpointAuthorizer.emptyGrant(actor.permissionVersion);
      }
      return this.resolver.resolve(actor.tenantId, actor.userId);
    }
    if (ActorGuards.isCustomer(actor)) {
      return EndpointAuthorizer.emptyGrant(actor.permissionVersion);
    }
    if (ActorGuards.isServiceAccount(actor)) {
      return {
        permissions: actor.permissions,
        platformRoles: [],
        features: [],
        flags: [],
        permissionVersion: '0.0',
      };
    }
    return EndpointAuthorizer.emptyGrant('0.0');
  }

  /** A customer brings the permissions its business gave it only if the route requires some. */
  private async customerGrantFor(
    route: RouteDefinition,
    actor: Actor,
  ): Promise<CustomerGrant | null> {
    if (
      !ActorGuards.isCustomer(actor) ||
      (route.access.permissions?.length ?? 0) === 0
    ) {
      return null;
    }
    return this.customers.resolve(actor.tenantId, actor.customerId);
  }

  private static emptyGrant(permissionVersion: string): AccessGrant {
    return {
      permissions: [],
      platformRoles: [],
      features: [],
      flags: [],
      permissionVersion,
    };
  }
}
