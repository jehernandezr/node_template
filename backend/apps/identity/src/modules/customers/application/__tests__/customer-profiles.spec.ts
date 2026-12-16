import { CustomerStatus, IdentityErrorCode } from '@contracts/identity';
import { CustomersHarness } from '../../__tests__/utils/index.ts';

const { OPEN, OTHER } = CustomersHarness;

describe('CustomerProfiles', () => {
  it('shows a customer their own account', async () => {
    const harness = new CustomersHarness();
    await harness.verifiedCustomer(OPEN.slug, 'carla@example.com');
    const account = await harness.accounts
      .forTenant(OPEN.id)
      .findByEmail('carla@example.com');

    const profile = await harness.profiles.of({
      customerId: account?.id ?? '',
      tenantId: OPEN.id,
    });

    expect(profile).toEqual({
      id: account?.id,
      tenantId: OPEN.id,
      email: 'carla@example.com',
      displayName: 'Carla',
      locale: 'es-CO',
      status: CustomerStatus.Active,
      createdAt: harness.clock.now().toISOString(),
      emailVerifiedAt: harness.clock.now().toISOString(),
    });
  });

  it('ends the session of a customer whose account is gone', async () => {
    const harness = new CustomersHarness();

    await expect(
      harness.profiles.of({ customerId: OPEN.id, tenantId: OPEN.id }),
    ).rejects.toMatchObject({ code: IdentityErrorCode.SessionRevoked });
  });

  it('pages the customers of one business, newest first, without those of another', async () => {
    const harness = new CustomersHarness();
    for (const name of ['ana', 'bea', 'cata']) {
      await harness.signUp.execute(
        CustomersHarness.request(OPEN.slug, `${name}@example.com`),
      );
    }
    await harness.signUp.execute(
      CustomersHarness.request(OTHER.slug, 'dora@example.com'),
    );

    const first = await harness.profiles.page(OPEN.id, { limit: 2 });
    const second = await harness.profiles.page(OPEN.id, {
      limit: 2,
      after: first.nextCursor ?? undefined,
    });

    expect(first.items.map((item) => item.email)).toEqual([
      'cata@example.com',
      'bea@example.com',
    ]);
    expect(first.nextCursor).toEqual(expect.any(String));
    expect(second.items.map((item) => item.email)).toEqual(['ana@example.com']);
    expect(second.nextCursor).toBeNull();
  });
});
