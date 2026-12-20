import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { AccessTokenBuilder } from '../../__tests__/utils/access-token-builder.ts';
import { AccessKind, Access } from '@contracts/platform';
import {
  AuthMethodReference,
  FeatureFlag,
  PlanFeature,
  PlatformRole,
  Permission,
  TokenAudience,
} from '@contracts/identity';
import { ActorType } from '@platform/observability';
import type {
  Actor,
  CustomerActor,
  ServiceAccountActor,
  SystemActor,
  UserActor,
} from '../../actor/actor.ts';
import type { AccessGrant } from '../access-grant.ts';
import { AccessEvaluator } from '../access-evaluator.ts';
import { AccessOutcome } from '../access-outcome.enum.ts';
import type { AccessRequirement } from '@contracts/platform';

const ids = new SequentialIdGenerator();

/** `jti` of the test access token. */
const JTI = AccessTokenBuilder.TOKEN_ID;

const NOW = new FixedClock().now();
const NOW_SECONDS = NOW.getTime() / 1000;

/** Builders of actors and grants for the evaluator cases. */
class Fixtures {
  static user(overrides: Partial<UserActor> = {}): UserActor {
    return {
      kind: ActorType.User,
      userId: AccessTokenBuilder.USER_ID,
      tenantId: AccessTokenBuilder.TENANT_ID,
      homeTenantId: AccessTokenBuilder.TENANT_ID,
      sessionId: AccessTokenBuilder.SESSION_ID,
      audience: TokenAudience.Api,
      authMethods: [AuthMethodReference.Password],
      authTime: NOW_SECONDS,
      roles: [],
      platformRoles: [],
      permissionVersion: '1.1',
      region: 'us',
      sessionExpiresAt: NOW_SECONDS + 3600,
      tokenId: JTI,
      ...overrides,
    };
  }

  static serviceAccount(): ServiceAccountActor {
    return {
      kind: ActorType.ServiceAccount,
      serviceAccountId: ids.next().toString(),
      apiKeyId: ids.next().toString(),
      tenantId: AccessTokenBuilder.TENANT_ID,
      permissions: [Permission.TasksRead],
    };
  }

  static customer(): CustomerActor {
    return {
      kind: ActorType.Customer,
      customerId: ids.next().toString(),
      tenantId: AccessTokenBuilder.TENANT_ID,
      sessionId: AccessTokenBuilder.SESSION_ID,
      authMethods: [AuthMethodReference.Password],
      authTime: NOW_SECONDS,
      permissionVersion: '0.0',
      region: 'us',
      sessionExpiresAt: NOW_SECONDS + 3600,
      tokenId: JTI,
    };
  }

  static guest(): CustomerActor {
    return {
      ...Fixtures.customer(),
      authMethods: [AuthMethodReference.Guest],
    };
  }

  static system(): SystemActor {
    return { kind: ActorType.System, name: 'scheduler' };
  }

  static grant(overrides: Partial<AccessGrant> = {}): AccessGrant {
    return {
      permissions: [Permission.TasksRead, Permission.TasksWrite],
      platformRoles: [],
      features: [],
      flags: [],
      permissionVersion: '1.1',
      ...overrides,
    };
  }
}

const evaluator = new AccessEvaluator();

const decide = (
  requirement: AccessRequirement,
  actor: Actor,
  grant: AccessGrant = Fixtures.grant(),
): ReturnType<AccessEvaluator['evaluate']> =>
  evaluator.evaluate({ requirement, actor, grant, now: NOW });

describe('AccessEvaluator', () => {
  describe('public routes', () => {
    it('allows a system actor on a public route', () => {
      expect(decide(Access.public(), Fixtures.system())).toEqual({
        outcome: AccessOutcome.Allowed,
      });
    });
  });

  describe('customer routes', () => {
    const empty = Fixtures.grant({ permissions: [] });

    it('allows a customer of the business on a customer route', () => {
      expect(decide(Access.customer(), Fixtures.customer(), empty)).toEqual({
        outcome: AccessOutcome.Allowed,
      });
    });

    it.each<[string, Actor]>([
      ['a staff user', Fixtures.user()],
      ['a service account', Fixtures.serviceAccount()],
      ['the system', Fixtures.system()],
    ])('forbids %s on a customer route', (_name, actor) => {
      expect(decide(Access.customer(), actor)).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [],
      });
    });

    it('forbids a guest on a customer route that does not take guests', () => {
      expect(decide(Access.customer(), Fixtures.guest(), empty)).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [],
      });
    });

    it('allows a guest and a customer with an account on a route that takes guests', () => {
      const route = Access.customer({ guests: true });
      expect(decide(route, Fixtures.guest(), empty)).toEqual({
        outcome: AccessOutcome.Allowed,
      });
      expect(decide(route, Fixtures.customer(), empty)).toEqual({
        outcome: AccessOutcome.Allowed,
      });
    });

    it('forbids a guest on a route that takes guests but asks for a permission a guest never has', () => {
      expect(
        evaluator.evaluate({
          requirement: Access.customer({
            guests: true,
            permissions: ['orders:place'],
          }),
          actor: Fixtures.guest(),
          grant: empty,
          customerGrant: { permissions: [] },
          now: NOW,
        }),
      ).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: ['orders:place'],
      });
    });

    it('allows a customer whose business gave every permission of the route', () => {
      const decision = evaluator.evaluate({
        requirement: Access.customer({ permissions: ['orders:place'] }),
        actor: Fixtures.customer(),
        grant: empty,
        customerGrant: { permissions: ['orders:place', 'orders:read'] },
        now: NOW,
      });

      expect(decision).toEqual({ outcome: AccessOutcome.Allowed });
    });

    it('forbids a customer missing a permission of the route with the exact missing list', () => {
      const decision = evaluator.evaluate({
        requirement: Access.customer({
          permissions: ['orders:place', 'orders:refund'],
        }),
        actor: Fixtures.customer(),
        grant: Fixtures.grant(),
        customerGrant: { permissions: ['orders:place'] },
        now: NOW,
      });

      expect(decision).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: ['orders:refund'],
      });
    });

    it('forbids a customer on a route with permissions when none were resolved', () => {
      expect(
        decide(
          Access.customer({ permissions: ['orders:place'] }),
          Fixtures.customer(),
        ),
      ).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: ['orders:place'],
      });
    });

    it('forbids a customer on a staff route, even one without permissions', () => {
      expect(
        decide(Access.authenticated(), Fixtures.customer(), empty),
      ).toEqual({ outcome: AccessOutcome.Forbidden, missing: [] });
    });
  });

  describe('permissions and roles', () => {
    it('forbids a system actor on an authenticated route with the exact missing list', () => {
      const requirement = Access.authenticated({
        permissions: [Permission.TasksRead],
        platformRoles: [PlatformRole.Support],
      });

      expect(decide(requirement, Fixtures.system())).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [Permission.TasksRead, PlatformRole.Support],
      });
    });

    it('allows a user whose grant has every permission', () => {
      const requirement = Access.authenticated({
        permissions: [Permission.TasksRead, Permission.TasksWrite],
      });

      expect(decide(requirement, Fixtures.user())).toEqual({
        outcome: AccessOutcome.Allowed,
      });
    });

    it('forbids a user missing one permission with the exact missing list', () => {
      const requirement = Access.authenticated({
        permissions: [Permission.TasksRead, Permission.BillingWrite],
      });

      expect(decide(requirement, Fixtures.user())).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [Permission.BillingWrite],
      });
    });

    it('allows a service account whose grant carries its permissions', () => {
      const requirement = Access.authenticated({
        permissions: [Permission.TasksRead],
      });

      expect(
        decide(
          requirement,
          Fixtures.serviceAccount(),
          Fixtures.grant({
            permissions: [Permission.TasksRead],
          }),
        ),
      ).toEqual({ outcome: AccessOutcome.Allowed });
    });

    it('forbids a service account on platform roles with the roles as missing', () => {
      const requirement = Access.authenticated({
        platformRoles: [PlatformRole.SuperAdmin],
      });

      expect(
        decide(
          requirement,
          Fixtures.serviceAccount(),
          Fixtures.grant({
            platformRoles: [PlatformRole.SuperAdmin],
          }),
        ),
      ).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [PlatformRole.SuperAdmin],
      });
    });

    it('forbids a service account on MFA age with an empty missing list', () => {
      const requirement = Access.authenticated({ mfaMaxAgeMinutes: 10 });

      expect(decide(requirement, Fixtures.serviceAccount())).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [],
      });
    });

    it('allows a user whose grant carries the platform role', () => {
      const requirement = Access.authenticated({
        platformRoles: [PlatformRole.Support, PlatformRole.Finance],
      });

      expect(
        decide(
          requirement,
          Fixtures.user(),
          Fixtures.grant({
            platformRoles: [PlatformRole.Finance],
          }),
        ),
      ).toEqual({ outcome: AccessOutcome.Allowed });
    });

    it('forbids a user whose grant lacks the platform role', () => {
      const requirement = Access.authenticated({
        platformRoles: [PlatformRole.Support],
      });

      expect(decide(requirement, Fixtures.user())).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [PlatformRole.Support],
      });
    });
  });

  describe('plan features', () => {
    const requirement = Access.authenticated({
      permissions: [Permission.TasksRead],
      features: [PlanFeature.AdvancedReports],
    });

    it('allows a user whose tenant plan includes the feature', () => {
      const grant = Fixtures.grant({
        features: [PlanFeature.AdvancedReports],
      });

      expect(decide(requirement, Fixtures.user(), grant)).toEqual({
        outcome: AccessOutcome.Allowed,
      });
    });

    it('reports the features the plan does not include', () => {
      expect(decide(requirement, Fixtures.user())).toEqual({
        outcome: AccessOutcome.FeatureNotIncluded,
        missing: [PlanFeature.AdvancedReports],
      });
    });

    it('prefers a missing permission over a missing feature', () => {
      const grant = Fixtures.grant({ permissions: [] });

      expect(decide(requirement, Fixtures.user(), grant)).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [Permission.TasksRead],
      });
    });
  });

  describe('feature flags', () => {
    const requirement = Access.authenticated({
      permissions: [Permission.BillingWrite],
      flags: [FeatureFlag.NewReports],
    });

    it('allows a user with the flag on and the permission held', () => {
      const grant = Fixtures.grant({
        permissions: [Permission.BillingWrite],
        flags: [FeatureFlag.NewReports],
      });

      expect(decide(requirement, Fixtures.user(), grant)).toEqual({
        outcome: AccessOutcome.Allowed,
      });
    });

    it('hides the route behind a disabled flag even without the permission', () => {
      expect(decide(requirement, Fixtures.user())).toEqual({
        outcome: AccessOutcome.FlagDisabled,
      });
    });
  });

  describe('MFA window of 10 minutes', () => {
    const requirement = Access.authenticated({ mfaMaxAgeMinutes: 10 });

    it.each<[string, readonly AuthMethodReference[], number]>([
      ['only a password', [AuthMethodReference.Password], 0],
      [
        'a second factor only in the past 11 minutes',
        [AuthMethodReference.Password, AuthMethodReference.Totp],
        11 * 60,
      ],
    ])('requires step-up for %s', (_name, methods, ageSeconds) => {
      const actor = Fixtures.user({
        authMethods: methods,
        authTime: NOW_SECONDS - ageSeconds,
      });

      expect(decide(requirement, actor)).toEqual({
        outcome: AccessOutcome.StepUpRequired,
      });
    });

    it.each<[string, readonly AuthMethodReference[], number]>([
      [
        'a TOTP one minute ago',
        [AuthMethodReference.Password, AuthMethodReference.Totp],
        60,
      ],
      ['a passkey with no age', [AuthMethodReference.Passkey], 0],
      [
        'a TOTP exactly 600 seconds ago',
        [AuthMethodReference.Password, AuthMethodReference.Totp],
        600,
      ],
    ])('allows %s', (_name, methods, ageSeconds) => {
      const actor = Fixtures.user({
        authMethods: methods,
        authTime: NOW_SECONDS - ageSeconds,
      });

      expect(decide(requirement, actor)).toEqual({
        outcome: AccessOutcome.Allowed,
      });
    });

    it('forbids instead of asking for step-up when a permission is also missing', () => {
      const combined = Access.authenticated({
        permissions: [Permission.BillingWrite],
        mfaMaxAgeMinutes: 10,
      });

      expect(decide(combined, Fixtures.user())).toEqual({
        outcome: AccessOutcome.Forbidden,
        missing: [Permission.BillingWrite],
      });
    });
  });

  describe('public requirement kind', () => {
    it('keeps the public kind distinct from authenticated', () => {
      expect(Access.public().kind).toBe(AccessKind.Public);
    });
  });
});
