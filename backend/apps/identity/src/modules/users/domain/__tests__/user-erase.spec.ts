import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { UserStatus } from '@contracts/identity';
import { User } from '../user.ts';

const EMAIL_VERIFIED_AT = new FixedClock().now();

const ids = new SequentialIdGenerator();
const ID = ids.next().toString();
const HOME_TENANT_ID = ids.next().toString();

const ana = () =>
  User.rehydrate({
    id: ID,
    homeTenantId: HOME_TENANT_ID,
    email: 'ana@example.com',
    emailFingerprint: Buffer.from('fingerprint'),
    emailVerifiedAt: EMAIL_VERIFIED_AT,
    status: UserStatus.Suspended,
    displayName: 'Ana',
    locale: 'es',
    lastTenantId: HOME_TENANT_ID,
  });

describe('User.erase', () => {
  it('keeps a deleted row without the email, the name or the last tenant of the person', () => {
    const user = ana();

    expect(user.erase()).toBe(true);
    expect(user.snapshot()).toEqual({
      id: ID,
      homeTenantId: HOME_TENANT_ID,
      email: `${ID}@erased.invalid`,
      emailFingerprint: Buffer.from(ID),
      status: UserStatus.Deleted,
      displayName: '-',
      locale: 'es',
    });
  });

  it('erases once', () => {
    const user = ana();
    user.erase();

    expect(user.erase()).toBe(false);
  });
});
