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

  it('keeps a new hash of the same password', () => {
    const account = aNewAccount();

    account.rehash('hash-2');

    expect(account.snapshot().passwordHash).toBe('hash-2');
  });
});
