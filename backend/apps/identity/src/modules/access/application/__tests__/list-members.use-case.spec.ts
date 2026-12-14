import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { UserStatus } from '@contracts/identity';
import { InMemoryUsersFacade } from '../../../users/__tests__/utils/index.ts';
import { InMemoryTenantAccessRepository } from '../../__tests__/utils/index.ts';
import type { Membership } from '../../domain/membership.ts';
import { ListMembersUseCase } from '../list-members.use-case.ts';

const JOINED_AT = new FixedClock().now();

const testIds = new SequentialIdGenerator();

/** Tenant access that refuses to load every membership: a page must read only its own rows. */
class PageOnlyTenantAccess extends InMemoryTenantAccessRepository {
  override listMemberships(): Promise<readonly Membership[]> {
    throw new Error('A page must not load every membership of the tenant');
  }
}

const TENANT = testIds.next().toString();
const FIRST = testIds.next().toString();
const SECOND = testIds.next().toString();
const THIRD = testIds.next().toString();
const USER_IDS = [THIRD, FIRST, SECOND];
const rankOf = (userId: string): number =>
  [FIRST, SECOND, THIRD].indexOf(userId) + 1;

describe('ListMembers', () => {
  const tenantAccess = new PageOnlyTenantAccess();
  const users = new InMemoryUsersFacade();
  const listing = new ListMembersUseCase(tenantAccess, users);

  beforeAll(async () => {
    for (const userId of USER_IDS) {
      users.add({
        id: userId,
        homeTenantId: TENANT,
        email: `member.${rankOf(userId)}@example.com`,
        status: UserStatus.Active,
        displayName: `Member ${rankOf(userId)}`,
        locale: 'en',
      });
      await tenantAccess.insertMembership({
        id: userId,
        tenantId: TENANT,
        userId,
        homeTenantId: TENANT,
        groupIds: [],
        permissionVersion: 1,
        joinedAt: JOINED_AT,
        leavingSince: null,
      });
    }
  });

  describe('the first page', () => {
    it('returns the lowest user ids and points the cursor at the last one', async () => {
      const page = await listing.execute(TENANT, { limit: 2 });

      expect(page).toEqual({
        items: [
          expect.objectContaining({
            userId: USER_IDS[1],
            email: 'member.1@example.com',
          }),
          expect.objectContaining({ userId: USER_IDS[2] }),
        ],
        nextCursor: USER_IDS[2],
      });
    });
  });

  describe('the last page', () => {
    it('returns the members after the cursor without a next cursor', async () => {
      const page = await listing.execute(TENANT, {
        limit: 2,
        after: USER_IDS[2],
      });

      expect(page).toEqual({
        items: [expect.objectContaining({ userId: USER_IDS[0] })],
        nextCursor: null,
      });
    });
  });

  describe('a cursor that is not a user id', () => {
    it('returns an empty page', async () => {
      const page = await listing.execute(TENANT, { after: 'bm90LWEtdXNlcg' });

      expect(page).toEqual({ items: [], nextCursor: null });
    });
  });
});
