import { DurationMs } from '@platform/kernel';
import { FixedClock } from '@platform/kernel/test-utils';
import { InvitationStatus } from '@contracts/identity';
import { InvitationToken } from '../invitation-token.ts';
import { Invitation } from '../invitation.ts';

const NOW = new FixedClock().now();
const EXPIRES_AT = new Date(NOW.getTime() + 7 * DurationMs.Day);
const LATER = new Date(NOW.getTime() + 8 * DurationMs.Day);

function anInvitation(): Invitation {
  return Invitation.issue({
    id: 'i-1',
    tenantId: 't-1',
    email: 'pia@example.com',
    groupIds: [],
    invitedBy: 'u-1',
    tokenHash: 'h',
    expiresAt: EXPIRES_AT,
  });
}

describe('Invitation', () => {
  it('is pending until it expires', () => {
    const invitation = anInvitation();

    expect(invitation.statusAt(NOW)).toBe(InvitationStatus.Pending);
    expect(invitation.statusAt(LATER)).toBe(InvitationStatus.Expired);
    expect(invitation.isUsable(LATER)).toBe(false);
  });

  it('is revoked only while pending', () => {
    const invitation = anInvitation();

    expect(invitation.revoke(LATER)).toBe(false);
    expect(invitation.revoke(NOW)).toBe(true);
    expect(invitation.revoke(NOW)).toBe(false);
    expect(invitation.statusAt(NOW)).toBe(InvitationStatus.Revoked);
  });

  it('stays accepted after use', () => {
    const invitation = anInvitation();

    invitation.accept();

    expect(invitation.statusAt(NOW)).toBe(InvitationStatus.Accepted);
  });
});

describe('InvitationToken', () => {
  it('carries the tenant to its shard', () => {
    const token = new InvitationToken('tenant-1', Buffer.from('secret'));

    expect(InvitationToken.parse(token.format())?.tenantId).toBe('tenant-1');
    expect(InvitationToken.parse('iv2_tenant_secret')).toBeNull();
  });
});
