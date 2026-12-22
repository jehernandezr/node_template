import { AccessKind } from '../enums/access-kind.enum.ts';
import type { AccessRequirement } from '../types/access-requirement.type.ts';

/** Options of an authenticated route. */
export interface AuthenticatedAccessOptions {
  readonly permissions?: readonly string[];
  readonly platformRoles?: readonly string[];
  readonly mfaMaxAgeMinutes?: number;
  /** Features the tenant's plan must include (all of them). */
  readonly features?: readonly string[];
  /** Feature flags that must be on for the user (all of them). */
  readonly flags?: readonly string[];
}

/** Options of a route of a business's customers. */
export interface CustomerAccessOptions {
  /** Permissions the business must have given the customer (all of them), from its own catalog. */
  readonly permissions?: readonly string[];
  /** Whether a guest's session passes too, as on the routes of a purchase; a guest has no permissions. */
  readonly guests?: boolean;
}

/** Builders of `AccessRequirement`. */
export const Access = {
  /** Route without a session. */
  public(): AccessRequirement {
    return Object.freeze({ kind: AccessKind.Public });
  },
  /** Route with an access token and, optionally, permissions, roles, plan features, flags or recent MFA. */
  authenticated(options: AuthenticatedAccessOptions = {}): AccessRequirement {
    const requirement: {
      kind: AccessKind;
      permissions?: readonly string[];
      platformRoles?: readonly string[];
      mfaMaxAgeMinutes?: number;
      features?: readonly string[];
      flags?: readonly string[];
    } = { kind: AccessKind.Authenticated };
    if (options.permissions?.length) {
      requirement.permissions = Object.freeze([...options.permissions]);
    }
    if (options.platformRoles?.length) {
      requirement.platformRoles = Object.freeze([...options.platformRoles]);
    }
    if (options.features?.length) {
      requirement.features = Object.freeze([...options.features]);
    }
    if (options.flags?.length) {
      requirement.flags = Object.freeze([...options.flags]);
    }
    if (options.mfaMaxAgeMinutes !== undefined) {
      requirement.mfaMaxAgeMinutes = options.mfaMaxAgeMinutes;
    }
    return Object.freeze(requirement);
  },
  /**
   * Route of a business's customer, with a customer access token of that tenant and, optionally, permissions. A
   * guest's session passes only when `guests` is set.
   */
  customer(options: CustomerAccessOptions = {}): AccessRequirement {
    const requirement: {
      kind: AccessKind;
      permissions?: readonly string[];
      guests?: boolean;
    } = { kind: AccessKind.Customer };
    if (options.permissions?.length) {
      requirement.permissions = Object.freeze([...options.permissions]);
    }
    if (options.guests === true) {
      requirement.guests = true;
    }
    return Object.freeze(requirement);
  },
  /**
   * Route of an incoming webhook, authenticated by the signature of the named sender instead of a token; the service
   * declares the sender, its scheme and its secrets in `HttpModule`.
   */
  signed(source: string): AccessRequirement {
    if (source.trim() === '') {
      throw new Error('A signed route names its webhook source');
    }
    return Object.freeze({ kind: AccessKind.Signed, source });
  },
} as const;
