import {
  AuthMethodReference,
  ClientPlatform,
  IdentityErrorCode,
  SessionRevokedEvent,
  TenantKind,
  TenantLifecycle,
  TokenAudience,
  UserStatus,
} from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { InMemoryAuthState } from '@platform/auth/test-utils';
import { DurationMs } from '@platform/kernel';
import {
  FixedClock,
  FixedRandomSource,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import { ShardingError, ShardingErrorCode } from '@platform/sharding';
import { StaticAppConfig } from '../../../../__tests__/utils/index.ts';
import { IdentitySettings } from '../../../../identity.settings.ts';
import { HmacSecretHasher } from '../../../../shared/security/hmac-secret-hasher.ts';
import { SecretGenerator } from '../../../../shared/security/secret-generator.ts';
import { InMemoryCustomersFacade } from '../../../customers/__tests__/utils/index.ts';
import { InMemoryTenantsFacade } from '../../../tenants/__tests__/utils/index.ts';
import { InMemoryTokensFacade } from '../../../tokens/__tests__/utils/index.ts';
import { InMemoryUsersFacade } from '../../../users/__tests__/utils/index.ts';
import { InMemorySessionRepository } from '../../__tests__/utils/index.ts';
import { Session, type SessionAudience } from '../../domain/session.ts';
import { RefreshSessionUseCase } from '../refresh-session.use-case.ts';
import { SessionRevoker } from '../session-revoker.ts';
import { SessionTokenIssuer } from '../session-token-issuer.ts';

const testIds = new SequentialIdGenerator();

const ANA = {
  userId: testIds.next().toString(),
  homeTenantId: testIds.next().toString(),
};
const ANA_AS_CUSTOMER = {
  customerId: ANA.userId,
  tenantId: ANA.homeTenantId,
};
const SESSION = testIds.next().toString();
const START = new FixedClock().now();

/** Sessions whose shard the router may not find, as with a home tenant the directory does not know. */
class RoutedSessions extends InMemorySessionRepository {
  unknownTenant = false;

  override async find(
    userId: string,
    sessionId: string,
  ): Promise<Session | null> {
    if (this.unknownTenant) {
      throw new ShardingError(ShardingErrorCode.UnknownTenant, 'no placement');
    }
    return super.find(userId, sessionId);
  }
}

class RefreshHarness {
  readonly clock = new FixedClock(START);
  readonly transactions = new InMemoryTransactionManager();
  readonly sessions = new RoutedSessions(this.transactions);
  readonly bus = new RecordingMessageBus(this.transactions);
  readonly users = new InMemoryUsersFacade();
  readonly customers = new InMemoryCustomersFacade();
  readonly tenants = new InMemoryTenantsFacade().add({
    id: ANA.homeTenantId,
    slug: 'acme',
    name: 'Acme',
    region: 'us-east-1',
    kind: TenantKind.Organization,
    status: TenantLifecycle.Active,
  });
  readonly issuer = new SessionTokenIssuer(
    new InMemoryTokensFacade(),
    new SecretGenerator(new FixedRandomSource()),
    new HmacSecretHasher(['test', 'secret', 'key'].join('-')),
  );
  private readonly settings = new IdentitySettings(new StaticAppConfig({}));
  readonly refresh = new RefreshSessionUseCase(
    this.sessions,
    this.issuer,
    new SessionRevoker(
      this.sessions,
      new InMemoryAuthState(),
      this.bus,
      this.transactions,
      this.clock,
      this.settings,
    ),
    this.users,
    this.customers,
    this.tenants,
    this.transactions,
    this.clock,
    this.settings,
  );

  async signedIn(status = UserStatus.Active): Promise<string> {
    this.users.add({
      id: ANA.userId,
      homeTenantId: ANA.homeTenantId,
      email: 'ana@example.com',
      status,
      displayName: 'Ana',
      locale: 'es',
    });
    return this.opened(TokenAudience.Api);
  }

  async signedInAsCustomer(): Promise<string> {
    this.customers.add(ANA_AS_CUSTOMER);
    return this.opened(TokenAudience.Customer);
  }

  private async opened(audience: SessionAudience): Promise<string> {
    const session = Session.open({
      id: SESSION,
      userId: ANA.userId,
      homeTenantId: ANA.homeTenantId,
      activeTenantId: ANA.homeTenantId,
      audience,
      deviceName: 'web',
      platform: ClientPlatform.Web,
      tokenSalt: this.issuer.newSalt(),
      generation: Session.FIRST_GENERATION,
      amr: [AuthMethodReference.Password],
      authTime: START,
      idleExpiresAt: new Date(START.getTime() + DurationMs.Day),
      absoluteExpiresAt: new Date(START.getTime() + 30 * DurationMs.Day),
      lastRefreshAt: START,
      ip: '203.0.113.5',
    });
    await this.sessions.insert(session);
    return this.issuer.sessionToken(session);
  }

  async stored(): Promise<Session | null> {
    return this.sessions.find(ANA.userId, SESSION);
  }
}

describe('RefreshSession', () => {
  it('rotates a customer session while the customer keeps an active account, without a staff user', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedInAsCustomer();

    const refreshed = await harness.refresh.execute(token);

    expect(refreshed.accessToken).toBe(`customer-token-for-${SESSION}`);
    expect(refreshed.sessionToken).not.toBe(token);
  });

  it('refuses a customer session whose account is no longer active', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedInAsCustomer();
    harness.customers.remove(ANA_AS_CUSTOMER);

    await expect(harness.refresh.execute(token)).rejects.toMatchObject({
      code: IdentityErrorCode.SessionRevoked,
    });
    expect((await harness.stored())?.snapshot().generation).toBe(
      Session.FIRST_GENERATION,
    );
  });

  it('answers a token whose route parts are not ids like an unknown token', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn();

    await expect(
      harness.refresh.execute(token.replace(ANA.homeTenantId, '..%2f..')),
    ).rejects.toMatchObject({ code: PlatformErrorCode.AuthUnauthenticated });
    await expect(
      harness.refresh.execute(
        token.replace(ANA.homeTenantId, ANA.homeTenantId.toUpperCase()),
      ),
    ).rejects.toMatchObject({ code: PlatformErrorCode.AuthUnauthenticated });
  });

  it('answers a home tenant the directory does not know like an unknown token', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn();
    harness.sessions.unknownTenant = true;

    await expect(harness.refresh.execute(token)).rejects.toMatchObject({
      code: PlatformErrorCode.AuthUnauthenticated,
    });
  });

  it('rotates the session token and issues a new access token', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn();

    const refreshed = await harness.refresh.execute(token);

    expect(refreshed.accessToken).toEqual(expect.any(String));
    expect(refreshed.sessionToken).not.toBe(token);
    expect((await harness.stored())?.snapshot().generation).toBe(
      Session.FIRST_GENERATION + 1,
    );
  });

  it('gives two tabs that refresh at the same time the same new token instead of revoking the session', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn();

    const [first, second] = await Promise.all([
      harness.refresh.execute(token),
      harness.refresh.execute(token),
    ]);

    expect(first.sessionToken).toBe(second.sessionToken);
    expect((await harness.stored())?.snapshot().generation).toBe(
      Session.FIRST_GENERATION + 1,
    );
    expect((await harness.stored())?.isRevoked()).toBe(false);
  });

  it('revokes the session as stolen when a rotated token comes back after the grace', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn();
    await harness.refresh.execute(token);
    harness.clock.advance(60_000);

    await expect(harness.refresh.execute(token)).rejects.toMatchObject({
      code: IdentityErrorCode.SessionReused,
    });
    expect((await harness.stored())?.isRevoked()).toBe(true);
    expect(harness.bus.types()).toContain(SessionRevokedEvent.type);
  });

  it('refuses a session past its idle expiry', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn();
    harness.clock.advance(DurationMs.Day + 1);

    await expect(harness.refresh.execute(token)).rejects.toMatchObject({
      code: IdentityErrorCode.SessionExpired,
    });
  });

  it('refuses the session of a suspended user without rotating it', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn(UserStatus.Suspended);

    await expect(harness.refresh.execute(token)).rejects.toMatchObject({
      code: IdentityErrorCode.UserSuspended,
    });
    expect((await harness.stored())?.snapshot().generation).toBe(
      Session.FIRST_GENERATION,
    );
  });

  it('answers a forged secret as an unknown token and leaves the session alone', async () => {
    const harness = new RefreshHarness();
    const token = await harness.signedIn();
    const forged = `${token.slice(0, -4)}AAAA`;

    await expect(harness.refresh.execute(forged)).rejects.toMatchObject({
      code: 'PLATFORM.AUTH.UNAUTHENTICATED',
    });
    expect((await harness.stored())?.isRevoked()).toBe(false);
  });

  it('refuses a missing token', async () => {
    const harness = new RefreshHarness();

    await expect(harness.refresh.execute(null)).rejects.toMatchObject({
      code: 'PLATFORM.AUTH.UNAUTHENTICATED',
    });
  });
});
