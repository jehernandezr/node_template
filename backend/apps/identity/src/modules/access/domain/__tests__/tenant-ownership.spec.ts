import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { IdentityErrorCode, TenantRole } from '@contracts/identity';
import type { Group } from '../group.ts';
import type { Membership } from '../membership.ts';
import { TenantOwnership } from '../tenant-ownership.ts';

const LEAVING = new FixedClock().now();

const OWNERS = 'group-owners';
const MEMBERS = 'group-members';
const GROUPS: readonly Group[] = [
  {
    id: OWNERS,
    tenantId: 'tenant-acme',
    name: 'Owners',
    systemRole: TenantRole.Owner,
    roleIds: [],
  },
  {
    id: MEMBERS,
    tenantId: 'tenant-acme',
    name: 'Members',
    systemRole: TenantRole.Member,
    roleIds: [],
  },
];

/** Memberships of the tenant with the groups and departure each test needs. */
class MembershipBuilder {
  static of(
    userId: string,
    groupId: string,
    leavingSince: Date | null = null,
  ): Membership {
    return {
      id: `membership-${userId}`,
      tenantId: 'tenant-acme',
      userId,
      homeTenantId: 'tenant-acme',
      groupIds: [groupId],
      permissionVersion: 1,
      joinedAt: new Date(LEAVING.getTime() - 24 * DurationMs.Day),
      leavingSince,
    };
  }
}

describe('TenantOwnership', () => {
  const ownership = new TenantOwnership(GROUPS);

  describe('a member who leaves', () => {
    it('lets an owner leave while another owner stays', () => {
      const ana = MembershipBuilder.of('ana', OWNERS);
      const memberships = [
        ana,
        MembershipBuilder.of('bea', OWNERS),
        MembershipBuilder.of('carla', MEMBERS),
      ];

      expect(() => ownership.assertCanLeave(ana, memberships)).not.toThrow();
    });

    it('refuses the last owner while other members stay', () => {
      const ana = MembershipBuilder.of('ana', OWNERS);
      const memberships = [ana, MembershipBuilder.of('carla', MEMBERS)];

      expect(() => ownership.assertCanLeave(ana, memberships)).toThrow(
        expect.objectContaining({ code: IdentityErrorCode.AccessLastOwner }),
      );
    });

    it('refuses an owner whose only fellow owner is already leaving', () => {
      const bea = MembershipBuilder.of('bea', OWNERS);
      const memberships = [
        MembershipBuilder.of('ana', OWNERS, LEAVING),
        bea,
        MembershipBuilder.of('carla', MEMBERS),
      ];

      expect(() => ownership.assertCanLeave(bea, memberships)).toThrow(
        expect.objectContaining({ code: IdentityErrorCode.AccessLastOwner }),
      );
    });

    it('lets the owner leave when nobody else is a member', () => {
      const ana = MembershipBuilder.of('ana', OWNERS);

      expect(() => ownership.assertCanLeave(ana, [ana])).not.toThrow();
    });

    it('counts a member who is leaving as someone who still needs an owner', () => {
      const ana = MembershipBuilder.of('ana', OWNERS);
      const memberships = [
        ana,
        MembershipBuilder.of('carla', MEMBERS, LEAVING),
      ];

      expect(() => ownership.assertCanLeave(ana, memberships)).toThrow(
        expect.objectContaining({ code: IdentityErrorCode.AccessLastOwner }),
      );
    });

    it('lets a member who is not an owner leave', () => {
      const carla = MembershipBuilder.of('carla', MEMBERS);
      const memberships = [MembershipBuilder.of('ana', OWNERS), carla];

      expect(() => ownership.assertCanLeave(carla, memberships)).not.toThrow();
    });
  });

  describe('a member who joins', () => {
    it('refuses a member while every owner is leaving', () => {
      const memberships = [MembershipBuilder.of('ana', OWNERS, LEAVING)];

      expect(() => ownership.assertCanJoin([MEMBERS], memberships)).toThrow(
        expect.objectContaining({ code: IdentityErrorCode.InvitationInvalid }),
      );
    });

    it('lets a new owner join while every owner is leaving', () => {
      const memberships = [MembershipBuilder.of('ana', OWNERS, LEAVING)];

      expect(() =>
        ownership.assertCanJoin([OWNERS], memberships),
      ).not.toThrow();
    });

    it('lets a member join while an owner stays', () => {
      const memberships = [
        MembershipBuilder.of('ana', OWNERS, LEAVING),
        MembershipBuilder.of('bea', OWNERS),
      ];

      expect(() =>
        ownership.assertCanJoin([MEMBERS], memberships),
      ).not.toThrow();
    });

    it('lets a member join a tenant that has no owner at all', () => {
      const memberships = [MembershipBuilder.of('carla', MEMBERS)];

      expect(() =>
        ownership.assertCanJoin([MEMBERS], memberships),
      ).not.toThrow();
    });
  });

  describe('a change of groups', () => {
    it('refuses to demote the only owner who is not leaving', () => {
      const bea = MembershipBuilder.of('bea', OWNERS);
      const memberships = [MembershipBuilder.of('ana', OWNERS, LEAVING), bea];

      expect(() =>
        ownership.assertOwnerRemains(bea, [MEMBERS], memberships),
      ).toThrow(
        expect.objectContaining({ code: IdentityErrorCode.AccessLastOwner }),
      );
    });

    it('lets an owner be removed while another owner stays', () => {
      const ana = MembershipBuilder.of('ana', OWNERS);
      const memberships = [ana, MembershipBuilder.of('bea', OWNERS)];

      expect(() =>
        ownership.assertOwnerRemains(ana, [], memberships),
      ).not.toThrow();
    });
  });
});
