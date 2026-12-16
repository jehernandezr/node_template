import { CustomerGrantSubject, IdentityErrorCode } from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { DurationMs } from '@platform/kernel';
import { CustomersHarness } from '../../__tests__/utils/index.ts';

const BAKERY = CustomersHarness.OPEN;
const FLORIST = CustomersHarness.OTHER;
const CARLA = 'carla.customer@example.com';
const DORA = 'dora.customer@example.com';

describe('customer access of a business', () => {
  let harness: CustomersHarness;
  let carla: string;

  beforeEach(async () => {
    harness = new CustomersHarness();
    carla = await harness.customerId(BAKERY.slug, CARLA);
    await harness.catalog.definePermission(BAKERY.id, {
      key: 'orders:place',
      description: 'Place orders',
    });
    await harness.catalog.definePermission(BAKERY.id, {
      key: 'orders:read',
      description: 'See own orders',
    });
    await harness.catalog.definePermission(BAKERY.id, {
      key: 'catering:order',
      description: 'Order catering',
    });
  });

  const permissionsOf = (customerId: string, tenantId = BAKERY.id) =>
    harness.permissions.of({ tenantId, customerId });

  describe('catalog', () => {
    it('lists the permissions by key and changes a description in place', async () => {
      await harness.catalog.definePermission(BAKERY.id, {
        key: 'orders:place',
        description: 'Place an order',
      });

      expect(await harness.catalog.listPermissions(BAKERY.id)).toEqual({
        items: [
          { key: 'catering:order', description: 'Order catering' },
          { key: 'orders:place', description: 'Place an order' },
          { key: 'orders:read', description: 'See own orders' },
        ],
      });
      expect(await harness.catalog.listPermissions(FLORIST.id)).toEqual({
        items: [],
      });
    });

    it('builds a rule set only from catalog permissions', async () => {
      await expect(
        harness.catalog.createRuleSet(BAKERY.id, {
          name: 'Shopper',
          permissions: ['orders:place', 'gifts:send'],
        }),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.CustomerAccessPermissionUnknown,
      });
    });

    it('refuses a second rule set with the same name', async () => {
      await harness.catalog.createRuleSet(BAKERY.id, {
        name: 'Shopper',
        permissions: ['orders:place'],
      });

      await expect(
        harness.catalog.createRuleSet(BAKERY.id, {
          name: 'Shopper',
          permissions: [],
        }),
      ).rejects.toMatchObject({ code: IdentityErrorCode.AccessNameTaken });
    });

    it('keeps a permission that a rule set uses and removes it once unused', async () => {
      const shopper = await harness.catalog.createRuleSet(BAKERY.id, {
        name: 'Shopper',
        permissions: ['orders:place'],
      });

      await expect(
        harness.catalog.deletePermission(BAKERY.id, 'orders:place'),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.CustomerAccessPermissionInUse,
      });
      await harness.catalog.deleteRuleSet(BAKERY.id, shopper.id);
      await harness.catalog.deletePermission(BAKERY.id, 'orders:place');
      await expect(
        harness.catalog.deletePermission(BAKERY.id, 'orders:place'),
      ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
    });
  });

  describe('grants', () => {
    it('gives a customer nothing until the business grants something', async () => {
      expect(await permissionsOf(carla)).toEqual([]);
    });

    it('gives a rule set to every customer through a group for every customer', async () => {
      const shopper = await harness.catalog.createRuleSet(BAKERY.id, {
        name: 'Shopper',
        permissions: ['orders:place', 'orders:read'],
      });
      const everyone = await harness.groups.create(BAKERY.id, {
        name: 'Everyone',
        everyCustomer: true,
      });
      await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Group,
        subjectId: everyone.id,
        ruleSetId: shopper.id,
      });
      const dora = await harness.customerId(BAKERY.slug, DORA);

      expect(await permissionsOf(carla)).toEqual([
        'orders:place',
        'orders:read',
      ]);
      expect(await permissionsOf(dora)).toEqual([
        'orders:place',
        'orders:read',
      ]);
    });

    it('adds one permission to a single customer on top of its groups', async () => {
      await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Customer,
        subjectId: carla,
        permission: 'catering:order',
      });

      expect(await permissionsOf(carla)).toEqual(['catering:order']);
    });

    it('changes what every holder of a rule set gets when the rule set changes', async () => {
      const shopper = await harness.catalog.createRuleSet(BAKERY.id, {
        name: 'Shopper',
        permissions: ['orders:read'],
      });
      await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Customer,
        subjectId: carla,
        ruleSetId: shopper.id,
      });

      await harness.catalog.updateRuleSet(BAKERY.id, {
        ruleSetId: shopper.id,
        name: 'Shopper',
        permissions: ['orders:place', 'orders:read'],
      });

      expect(await permissionsOf(carla)).toEqual([
        'orders:place',
        'orders:read',
      ]);
    });

    it('stops giving a grant once it expires', async () => {
      await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Customer,
        subjectId: carla,
        permission: 'catering:order',
        expiresAt: new Date(
          harness.clock.now().getTime() + DurationMs.Hour,
        ).toISOString(),
      });

      const before = await permissionsOf(carla);
      harness.clock.advance(DurationMs.Hour);

      expect(before).toEqual(['catering:order']);
      expect(await permissionsOf(carla)).toEqual([]);
    });

    it('stops giving a group grant once the membership expires', async () => {
      const vip = await harness.groups.create(BAKERY.id, {
        name: 'VIP',
        everyCustomer: false,
      });
      await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Group,
        subjectId: vip.id,
        permission: 'catering:order',
      });
      await harness.groups.addMember(BAKERY.id, {
        groupId: vip.id,
        customerId: carla,
        expiresAt: new Date(
          harness.clock.now().getTime() + DurationMs.Hour,
        ).toISOString(),
      });

      const before = await permissionsOf(carla);
      harness.clock.advance(DurationMs.Hour);

      expect(before).toEqual(['catering:order']);
      expect(await permissionsOf(carla)).toEqual([]);
    });

    it('takes back a grant and the grants of a deleted group', async () => {
      const vip = await harness.groups.create(BAKERY.id, {
        name: 'VIP',
        everyCustomer: true,
      });
      const direct = await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Customer,
        subjectId: carla,
        permission: 'orders:read',
      });
      await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Group,
        subjectId: vip.id,
        permission: 'catering:order',
      });

      await harness.grants.revoke(BAKERY.id, direct.id);
      await harness.groups.delete(BAKERY.id, vip.id);

      expect(await permissionsOf(carla)).toEqual([]);
      expect(
        await harness.grants.list(BAKERY.id, {
          subject: CustomerGrantSubject.Group,
          subjectId: vip.id,
        }),
      ).toEqual({ items: [] });
    });

    it.each([
      [
        'both a rule set and a permission',
        { ruleSetId: 'x', permission: 'orders:read' },
      ],
      ['neither a rule set nor a permission', {}],
    ])('refuses a grant with %s', async (_name, content) => {
      await expect(
        harness.grants.create(BAKERY.id, {
          subject: CustomerGrantSubject.Customer,
          subjectId: carla,
          ...content,
        }),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.CustomerAccessGrantInvalid,
      });
    });

    it('refuses an expiry that is not in the future', async () => {
      await expect(
        harness.grants.create(BAKERY.id, {
          subject: CustomerGrantSubject.Customer,
          subjectId: carla,
          permission: 'orders:read',
          expiresAt: harness.clock.now().toISOString(),
        }),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.CustomerAccessExpiryInPast,
      });
    });

    it('refuses a permission outside the catalog and a customer of another business', async () => {
      const elsewhere = await harness.customerId(FLORIST.slug, DORA);

      await expect(
        harness.grants.create(BAKERY.id, {
          subject: CustomerGrantSubject.Customer,
          subjectId: carla,
          permission: 'gifts:send',
        }),
      ).rejects.toMatchObject({
        code: IdentityErrorCode.CustomerAccessPermissionUnknown,
      });
      await expect(
        harness.grants.create(BAKERY.id, {
          subject: CustomerGrantSubject.Customer,
          subjectId: elsewhere,
          permission: 'orders:read',
        }),
      ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
    });
  });

  describe('groups', () => {
    it('pages the members of a group and changes the expiry of a member in place', async () => {
      const dora = await harness.customerId(BAKERY.slug, DORA);
      const vip = await harness.groups.create(BAKERY.id, {
        name: 'VIP',
        everyCustomer: false,
      });
      await harness.groups.addMember(BAKERY.id, {
        groupId: vip.id,
        customerId: carla,
      });
      await harness.groups.addMember(BAKERY.id, {
        groupId: vip.id,
        customerId: dora,
      });
      const expiresAt = new Date(
        harness.clock.now().getTime() + DurationMs.Hour,
      ).toISOString();
      await harness.groups.addMember(BAKERY.id, {
        groupId: vip.id,
        customerId: carla,
        expiresAt,
      });

      const first = await harness.groups.members(BAKERY.id, {
        groupId: vip.id,
        limit: 1,
      });
      const second = await harness.groups.members(BAKERY.id, {
        groupId: vip.id,
        limit: 1,
        after: first.nextCursor ?? '',
      });

      expect(
        [...first.items, ...second.items].map((m) => m.customerId),
      ).toEqual([dora, carla]);
      expect(second.items[0]).toMatchObject({ expiresAt });
      expect(second.nextCursor).toBeNull();
    });

    it('refuses a duplicated group name and an unknown group', async () => {
      await harness.groups.create(BAKERY.id, {
        name: 'VIP',
        everyCustomer: false,
      });

      await expect(
        harness.groups.create(BAKERY.id, { name: 'VIP', everyCustomer: true }),
      ).rejects.toMatchObject({ code: IdentityErrorCode.AccessNameTaken });
      await expect(
        harness.groups.addMember(BAKERY.id, {
          groupId: harness.ids.next().toString(),
          customerId: carla,
        }),
      ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
    });
  });

  describe('explanation for the staff', () => {
    it('shows the groups and current grants behind each permission', async () => {
      const everyone = await harness.groups.create(BAKERY.id, {
        name: 'Everyone',
        everyCustomer: true,
      });
      const grant = await harness.grants.create(BAKERY.id, {
        subject: CustomerGrantSubject.Group,
        subjectId: everyone.id,
        permission: 'orders:read',
      });

      expect(await harness.permissions.explain(BAKERY.id, carla)).toEqual({
        customerId: carla,
        permissions: ['orders:read'],
        groupIds: [everyone.id],
        grants: [grant],
      });
    });

    it('answers not found for a customer of another business', async () => {
      await expect(
        harness.permissions.explain(FLORIST.id, carla),
      ).rejects.toMatchObject({ code: PlatformErrorCode.ResourceNotFound });
    });

    it('gives an unknown customer no permissions', async () => {
      expect(await permissionsOf(harness.ids.next().toString())).toEqual([]);
    });
  });
});
