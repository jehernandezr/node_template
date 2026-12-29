import {
  AccessKind,
  PlatformErrorCode,
  type RouteDefinition,
} from '@contracts/platform';
import type {
  HttpTestClient,
  HttpTestResponse,
} from '@platform/http/test-utils';

/** How a routes test reaches its running service. */
export interface RouteAccessSubject {
  /** Every public route of the service. */
  readonly routes: readonly RouteDefinition[];
  /** A client without credentials. */
  anonymous(): HttpTestClient;
  /**
   * A client of a member of the test tenant with exactly these permissions.
   * @param userId Member.
   * @param permissions The permissions the member holds.
   */
  memberWith(
    userId: string,
    permissions: readonly string[],
  ): Promise<HttpTestClient>;
  /**
   * Calls a route with a valid body and path, so the answer depends only on access.
   * @param client Who calls.
   * @param route Route to call.
   */
  call(
    client: HttpTestClient,
    route: RouteDefinition,
  ): Promise<HttpTestResponse>;
}

/**
 * The access matrix every service runs on its public routes: 401 without a token, 403 to a member without the route's
 * permissions, and a success for a member with exactly them. A signed webhook route only gets the 401: a token never
 * opens it. Each route gets its own member, because a service caches
 * access by permission version and does not request it again; the member without permissions ends in `ff`, past any
 * route index.
 */
export class RouteAccessMatrix {
  private static readonly MEMBER_PREFIX = '0192f1b4-7c3a-7d2e-9a41-5b6c7d8e9c';

  constructor(private readonly subject: RouteAccessSubject) {}

  /** Declares the `access matrix` tests in the current suite. */
  describe(): void {
    const { subject } = this;
    const all = subject.routes.map(
      (route, index) => [route.id, route, index] as const,
    );
    const routes = all.filter(
      ([, route]) => route.access.kind !== AccessKind.Signed,
    );
    describe('access matrix', () => {
      it.each(all)('%s answers 401 without a token', async (_id, route) => {
        const response = await subject.call(subject.anonymous(), route);

        expect(response.status).toBe(401);
      });

      it.each(routes)(
        '%s answers 403 to a member without its permission',
        async (_id, route) => {
          const member = await subject.memberWith(
            `${RouteAccessMatrix.MEMBER_PREFIX}ff`,
            [],
          );

          const response = await subject.call(member, route);

          expect(response.status).toBe(403);
          expect(response.body).toMatchObject({
            code: PlatformErrorCode.AuthForbidden,
          });
        },
      );

      it.each(routes)(
        '%s lets in a member with exactly its permissions',
        async (_id, route, index) => {
          const member = await subject.memberWith(
            `${RouteAccessMatrix.MEMBER_PREFIX}${String(index).padStart(2, '0')}`,
            route.access.permissions ?? [],
          );

          const response = await subject.call(member, route);

          expect(response.status).toBeLessThan(300);
        },
      );
    });
  }
}
