import { FixedClock } from '@platform/kernel/test-utils';
import { AccessTokenVerifier, CachedAccessResolver } from '@platform/auth';
import {
  AccessTokenBuilder,
  FakeAccessGrantSource,
  InMemoryAuthState,
  TestKeyPair,
} from '@platform/auth/test-utils';

/** Signs and verifies test access tokens on one fixed clock, for the default user, tenant and session of the token. */
export class RealtimeTestAuth {
  static readonly USER_ID = AccessTokenBuilder.USER_ID;
  static readonly TENANT_ID = AccessTokenBuilder.TENANT_ID;
  static readonly HOME_TENANT_ID = AccessTokenBuilder.HOME_TENANT_ID;
  static readonly SESSION_ID = AccessTokenBuilder.SESSION_ID;

  private readonly keyPair = TestKeyPair.generate('realtime');
  /** Shared authentication state: the test revokes or suspends here. */
  readonly state = new InMemoryAuthState();
  /** The clock the tokens are issued and verified on, for the parts of a test that read the time. */
  readonly clock = new FixedClock();
  readonly verifier = new AccessTokenVerifier(
    this.keyPair.keySource(),
    this.state,
    new CachedAccessResolver(
      this.state,
      new FakeAccessGrantSource(),
      this.clock,
      { ttlMs: 1000, maxEntries: 10 },
    ),
    this.clock,
    'https://identity.test',
  );

  static async create(): Promise<RealtimeTestAuth> {
    const auth = new RealtimeTestAuth();
    await auth.state.setPermissionVersion(
      RealtimeTestAuth.TENANT_ID,
      undefined,
      1,
    );
    await auth.state.setPermissionVersion(
      RealtimeTestAuth.TENANT_ID,
      RealtimeTestAuth.USER_ID,
      1,
    );
    return auth;
  }

  /** Valid token of the test user with the given session. */
  token(sessionId = RealtimeTestAuth.SESSION_ID): string {
    return AccessTokenBuilder.aToken(
      Math.floor(this.clock.now().getTime() / 1000),
    )
      .withClaims({ sid: sessionId })
      .sign(this.keyPair);
  }

  /** Token signed with another key: the verifier does not recognize it. */
  forgedToken(): string {
    return AccessTokenBuilder.aToken(
      Math.floor(this.clock.now().getTime() / 1000),
    ).sign(TestKeyPair.generate('realtime'));
  }
}
