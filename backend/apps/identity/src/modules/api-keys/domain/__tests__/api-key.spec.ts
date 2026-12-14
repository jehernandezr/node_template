import { FixedClock } from '@platform/kernel/test-utils';
import { DurationMs } from '@platform/kernel';
import { ApiKeyEnvironment, ApiKeyStatus } from '@contracts/identity';
import { ApiKey } from '../api-key.ts';

const NOW = new FixedClock().now();

function aKey(expiresAt?: Date): ApiKey {
  return ApiKey.issue({
    id: 'k-1',
    tenantId: 't-1',
    serviceAccountId: 's-1',
    prefix: 'ABCDEFGHIJKL',
    secretHmac: 'h',
    environment: ApiKeyEnvironment.Live,
    ...(expiresAt === undefined ? {} : { expiresAt }),
    allowedCidrs: [],
    createdAt: NOW,
  });
}

describe('ApiKey', () => {
  it('stays usable during the rotation grace and not after it', () => {
    const key = aKey();

    key.rotate(new Date(NOW.getTime() + DurationMs.Hour));

    expect(key.snapshot().status).toBe(ApiKeyStatus.Rotated);
    expect(key.isUsable(new Date(NOW.getTime() + DurationMs.Hour - 1))).toBe(
      true,
    );
    expect(key.isUsable(new Date(NOW.getTime() + DurationMs.Hour))).toBe(false);
  });

  it('stops working once expired or revoked', () => {
    const expiring = aKey(new Date(NOW.getTime() + DurationMs.Hour));
    const revoked = aKey();

    expect(expiring.isExpired(new Date(NOW.getTime() + DurationMs.Hour))).toBe(
      true,
    );
    expect(expiring.isUsable(new Date(NOW.getTime() + DurationMs.Hour))).toBe(
      false,
    );
    expect(revoked.revoke()).toBe(true);
    expect(revoked.revoke()).toBe(false);
    expect(revoked.isUsable(NOW)).toBe(false);
  });
});
