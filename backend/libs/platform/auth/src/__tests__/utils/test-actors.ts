import { SequentialIdGenerator } from '@platform/kernel/test-utils';
import { AuthMethodReference, TokenAudience } from '@contracts/identity';

import { ActorType } from '@platform/observability';
import type {
  CustomerActor,
  ServiceAccountActor,
  UserActor,
} from '../../actor/actor.ts';

/** Authenticated actors of a tenant for the guard and interceptor tests, with new ids. */
export class TestActors {
  private static readonly ids = new SequentialIdGenerator();

  static serviceAccount(tenantId: string): ServiceAccountActor {
    return {
      kind: ActorType.ServiceAccount,
      serviceAccountId: TestActors.nextId(),
      apiKeyId: TestActors.nextId(),
      tenantId,
      permissions: [],
    };
  }

  static user(tenantId: string): UserActor {
    return {
      kind: ActorType.User,
      userId: TestActors.nextId(),
      tenantId,
      homeTenantId: tenantId,
      sessionId: TestActors.nextId(),
      audience: TokenAudience.Api,
      authMethods: [],
      authTime: 0,
      roles: [],
      platformRoles: [],
      permissionVersion: '1.1',
      region: 'us-east-1',
      sessionExpiresAt: 0,
      tokenId: TestActors.nextId(),
    };
  }

  /**
   * A customer signed in with a password at a business.
   * @param tenantId The business.
   * @param customerId The customer; a new id when absent.
   * @returns The customer actor.
   */
  static customer(
    tenantId: string,
    customerId = TestActors.nextId(),
  ): CustomerActor {
    return {
      kind: ActorType.Customer,
      customerId,
      tenantId,
      sessionId: TestActors.nextId(),
      authMethods: [AuthMethodReference.Password],
      authTime: 0,
      permissionVersion: '1.1',
      region: 'us-east-1',
      sessionExpiresAt: 0,
      tokenId: TestActors.nextId(),
    };
  }

  /**
   * A guest of a business: a customer session opened to buy without an account.
   * @param tenantId The business.
   * @param guestId The guest; a new id when absent.
   * @returns The guest's customer actor.
   */
  static guest(tenantId: string, guestId = TestActors.nextId()): CustomerActor {
    return {
      ...TestActors.customer(tenantId, guestId),
      authMethods: [AuthMethodReference.Guest],
    };
  }

  private static nextId(): string {
    return TestActors.ids.next().toString();
  }
}
