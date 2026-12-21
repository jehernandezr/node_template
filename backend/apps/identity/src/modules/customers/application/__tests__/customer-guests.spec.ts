import {
  AuthMethodReference,
  CustomerStatus,
  IdentityErrorCode,
  IdentityEvent,
  RevocationReason,
  TenantKind,
  TenantLifecycle,
  TokenAudience,
  type CustomerGuestSessionRequest,
} from '@contracts/identity';
import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryTenantsFacade } from '../../../tenants/__tests__/utils/index.ts';
import { CustomersHarness } from '../../__tests__/utils/index.ts';
import {
  CustomerGuestRetention,
  type GuestRetention,
} from '../../ports/customer-guest-retention.ts';
import { EraseUnclaimedGuestsUseCase } from '../erase-unclaimed-guests.use-case.ts';

const { OPEN, OTHER, CLOSED, SUSPENDED, CLIENT } = CustomersHarness;
const EMAIL = 'carla@example.com';

function guestRequest(
  slug: string,
  email = EMAIL,
): CustomerGuestSessionRequest {
  return { tenant: slug, email, displayName: 'Carla', locale: 'es-CO' };
}

async function guestIdsOf(
  harness: CustomersHarness,
  tenantId: string,
): Promise<string[]> {
  return harness.sessions.created
    .filter(
      (session) =>
        session.user.homeTenantId === tenantId &&
        session.authMethods.includes(AuthMethodReference.Guest),
    )
    .map((session) => session.user.userId);
}

describe('guests of a business', () => {
  it('opens a guest without a password and a customer session marked as a guest', async () => {
    const harness = new CustomersHarness();

    const tokens = await harness.guests.start({
      request: guestRequest(OPEN.slug, '  Carla@Example.COM '),
      client: CLIENT,
    });

    expect(tokens.sessionToken).toEqual(expect.any(String));
    const [session] = harness.sessions.created;
    expect(session).toMatchObject({
      audience: TokenAudience.Customer,
      authMethods: [AuthMethodReference.Guest],
      authTime: harness.clock.now(),
    });
    const guest = await harness.accounts
      .forTenant(OPEN.id)
      .find(session?.user.userId ?? '');
    expect(guest?.snapshot()).toMatchObject({
      tenantId: OPEN.id,
      email: EMAIL,
      status: CustomerStatus.Guest,
      passwordHash: null,
    });
  });

  it('opens a separate guest on every call with the same email, so no guest sees another one', async () => {
    const harness = new CustomersHarness();

    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });
    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });

    const ids = await guestIdsOf(harness, OPEN.id);
    expect(new Set(ids).size).toBe(2);
  });

  it.each([
    ['closed to guests', CLOSED.slug],
    ['suspended', SUSPENDED.slug],
    ['unknown', 'no-such-shop'],
  ])('refuses a guest at a business that is %s', async (_name, slug) => {
    const harness = new CustomersHarness();

    await expect(
      harness.guests.start({ request: guestRequest(slug), client: CLIENT }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.CustomerGuestsClosed });
    expect(harness.sessions.created).toEqual([]);
  });

  it('keeps a guest out of sign-in and lets the same email still sign up', async () => {
    const harness = new CustomersHarness();
    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });

    await expect(
      harness.signIn.execute({
        request: {
          tenant: OPEN.slug,
          email: EMAIL,
          password: CustomersHarness.PASSWORD,
        },
        client: CLIENT,
      }),
    ).rejects.toMatchObject({
      code: IdentityErrorCode.AuthInvalidCredentials,
    });
    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));
    expect(harness.tokenSentTo(EMAIL)).toEqual(expect.any(String));
  });

  it('claims the guests of the email when the new account verifies it, with one event each, and closes their sessions', async () => {
    const harness = new CustomersHarness();
    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });
    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });
    const guestIds = await guestIdsOf(harness, OPEN.id);

    const customerId = await harness.customerId(OPEN.slug, EMAIL);

    for (const guestId of guestIds) {
      const guest = await harness.accounts.forTenant(OPEN.id).find(guestId);
      expect(guest?.snapshot()).toMatchObject({
        status: CustomerStatus.Claimed,
        claimedBy: customerId,
        claimedAt: harness.clock.now(),
      });
    }
    expect(harness.bus.published).toEqual(
      guestIds.map((guestId) => ({
        type: IdentityEvent.CustomerGuestClaimed,
        data: {
          tenantId: OPEN.id,
          guestId,
          customerId,
          claimedAt: harness.clock.now().toISOString(),
        },
        tenantId: OPEN.id,
      })),
    );
    expect(harness.sessions.revokedForUser).toEqual(
      guestIds.map((guestId) => ({
        ref: { userId: guestId, homeTenantId: OPEN.id },
        reason: RevocationReason.GuestClaimed,
      })),
    );
  });

  it('lets an existing account claim later guests, once, and leaves guests of other emails and businesses alone', async () => {
    const harness = new CustomersHarness();
    const customerId = await harness.customerId(OPEN.slug, EMAIL);
    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });
    await harness.guests.start({
      request: guestRequest(OPEN.slug, 'someone@example.com'),
      client: CLIENT,
    });
    await harness.guests.start({
      request: guestRequest(OTHER.slug),
      client: CLIENT,
    });
    const [mine] = await guestIdsOf(harness, OPEN.id);

    const first = await harness.guests.claim({ customerId, tenantId: OPEN.id });
    const second = await harness.guests.claim({
      customerId,
      tenantId: OPEN.id,
    });

    expect(first).toEqual({ guestIds: [mine] });
    expect(second).toEqual({ guestIds: [] });
    expect(harness.bus.published).toHaveLength(1);
    const [other] = await guestIdsOf(harness, OTHER.id);
    expect(
      (await harness.accounts.forTenant(OTHER.id).find(other ?? ''))?.snapshot()
        .status,
    ).toBe(CustomerStatus.Guest);
  });

  it('claims nothing for an account that is not verified', async () => {
    const harness = new CustomersHarness();
    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });
    await harness.signUp.execute(CustomersHarness.request(OPEN.slug, EMAIL));
    const pending = await harness.accounts
      .forTenant(OPEN.id)
      .findByEmail(EMAIL);

    await expect(
      harness.guests.claim({
        customerId: pending?.id ?? '',
        tenantId: OPEN.id,
      }),
    ).resolves.toEqual({ guestIds: [] });
    expect(harness.bus.published).toEqual([]);
  });

  it('keeps an unclaimed guest session usable and closes it once claimed', async () => {
    const harness = new CustomersHarness();
    await harness.guests.start({
      request: guestRequest(OPEN.slug),
      client: CLIENT,
    });
    const [guestId] = await guestIdsOf(harness, OPEN.id);
    const facade = harness.facade();
    const ref = { customerId: guestId ?? '', tenantId: OPEN.id };

    await expect(facade.assertActive(ref)).resolves.toBeUndefined();
    await expect(facade.permissionsOf(ref)).resolves.toEqual([]);
    await harness.customerId(OPEN.slug, EMAIL);

    await expect(facade.assertActive(ref)).rejects.toMatchObject({
      code: IdentityErrorCode.SessionRevoked,
    });
  });
});

describe('erasure of unclaimed guests', () => {
  class RecordingRetention extends CustomerGuestRetention {
    readonly calls: { retentions: readonly GuestRetention[]; now: Date }[] = [];

    override async eraseUnclaimed(
      retentions: readonly GuestRetention[],
      now: Date,
    ): Promise<number> {
      this.calls.push({ retentions, now });
      return retentions.length;
    }
  }

  const TENANT_BASE = {
    name: 'Business',
    region: 'us-east-1',
    kind: TenantKind.Organization,
    status: TenantLifecycle.Active,
  };

  it('erases at the businesses that set a retention, and skips the pass when none did', async () => {
    const clock = new FixedClock();
    const tenants = new InMemoryTenantsFacade()
      .add({ ...TENANT_BASE, id: 'keeps', slug: 'keeps' })
      .add({
        ...TENANT_BASE,
        id: 'erases',
        slug: 'erases',
        customerGuestRetentionDays: 30,
      });
    const retention = new RecordingRetention();

    const erased = await new EraseUnclaimedGuestsUseCase(
      tenants,
      retention,
      clock,
    ).execute();
    const none = await new EraseUnclaimedGuestsUseCase(
      new InMemoryTenantsFacade(),
      retention,
      clock,
    ).execute();

    expect(erased).toBe(1);
    expect(none).toBe(0);
    expect(retention.calls).toEqual([
      { retentions: [{ tenantId: 'erases', days: 30 }], now: clock.now() },
    ]);
  });
});
