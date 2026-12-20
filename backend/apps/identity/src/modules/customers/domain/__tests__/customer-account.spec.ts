import { CustomerStatus } from '@contracts/identity';
import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { CustomerAccount } from '../customer-account.ts';

const ids = new SequentialIdGenerator();
const clock = new FixedClock();

const aNewAccount = (): CustomerAccount =>
  CustomerAccount.register({
    id: ids.next().toString(),
    tenantId: ids.next().toString(),
    email: 'carla@example.com',
    displayName: 'Carla',
    locale: 'es-CO',
    passwordHash: 'hash-1',
    createdAt: clock.now(),
  });

describe('CustomerAccount', () => {
  it('starts waiting for its email and cannot sign in yet', () => {
    const account = aNewAccount();

    expect(account.snapshot().status).toBe(CustomerStatus.PendingVerification);
    expect(account.isActive()).toBe(false);
  });

  it('activates once its email is verified, and only the first time counts', () => {
    const account = aNewAccount();
    const at = clock.now();

    expect(account.verifyEmail(at)).toBe(true);
    expect(account.verifyEmail(new Date(at.getTime() + 1_000))).toBe(false);
    expect(account.isActive()).toBe(true);
    expect(account.snapshot().emailVerifiedAt).toEqual(at);
  });

  it('stores a verified phone only on an active account, replacing the previous one', () => {
    const account = aNewAccount();
    const at = clock.now();

    expect(account.verifyPhone('+573001234567', at)).toBe(false);
    account.verifyEmail(at);
    expect(account.verifyPhone('+573001234567', at)).toBe(true);
    expect(account.verifyPhone('+573005550000', at)).toBe(true);
    expect(account.snapshot()).toMatchObject({
      phone: '+573005550000',
      phoneVerifiedAt: at,
    });
  });

  it('keeps a new hash of the same password', () => {
    const account = aNewAccount();

    account.rehash('hash-2');

    expect(account.snapshot().passwordHash).toBe('hash-2');
  });

  it('opens a guest without a password that is neither active nor verifiable', () => {
    const guest = CustomerAccount.guest({
      id: ids.next().toString(),
      tenantId: ids.next().toString(),
      email: 'carla@example.com',
      displayName: 'Carla',
      locale: 'es-CO',
      createdAt: clock.now(),
    });

    expect(guest.snapshot()).toMatchObject({
      status: CustomerStatus.Guest,
      passwordHash: null,
    });
    expect(guest.isGuest()).toBe(true);
    expect(guest.isActive()).toBe(false);
    expect(guest.verifyEmail(clock.now())).toBe(false);
  });

  it('gives a guest to one account only, once', () => {
    const guest = CustomerAccount.guest({
      id: ids.next().toString(),
      tenantId: ids.next().toString(),
      email: 'carla@example.com',
      displayName: 'Carla',
      locale: 'es-CO',
      createdAt: clock.now(),
    });
    const at = clock.now();

    expect(guest.claimBy('customer-1', at)).toBe(true);
    expect(guest.claimBy('customer-2', at)).toBe(false);
    expect(guest.snapshot()).toMatchObject({
      status: CustomerStatus.Claimed,
      claimedBy: 'customer-1',
      claimedAt: at,
    });
    expect(guest.isGuest()).toBe(false);
  });

  it('never treats a registered account as a guest to claim', () => {
    expect(aNewAccount().claimBy('customer-1', clock.now())).toBe(false);
  });
});
