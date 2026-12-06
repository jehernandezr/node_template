import { ShardingErrorCode } from '../../errors/sharding-error-code.enum.ts';
import { TenantStatus } from '../../model/tenant-status.enum.ts';
import { TestTenants } from '../../__tests__/utils/index.ts';
import { PlacementWriteRule } from '../placement-write-rule.ts';
import { AsyncCall } from './utils/async-call.ts';

describe('PlacementWriteRule', () => {
  describe('assertWritable', () => {
    it('lets an active tenant write', () => {
      expect(() =>
        PlacementWriteRule.assertWritable(TestTenants.One, TenantStatus.Active),
      ).not.toThrow();
    });

    it('blocks a migrating tenant with a retryable TenantMigrating error', async () => {
      await expect(
        AsyncCall.run(() =>
          PlacementWriteRule.assertWritable(
            TestTenants.One,
            TenantStatus.Migrating,
          ),
        ),
      ).rejects.toMatchObject({
        code: ShardingErrorCode.TenantMigrating,
        retryable: true,
        details: { tenantId: TestTenants.One },
      });
    });

    it('refuses an unknown status with TenantNotWritable', async () => {
      await expect(
        AsyncCall.run(() =>
          PlacementWriteRule.assertWritable(
            TestTenants.One,
            'frozen' as TenantStatus,
          ),
        ),
      ).rejects.toMatchObject({
        code: ShardingErrorCode.TenantNotWritable,
        details: { tenantId: TestTenants.One, status: 'frozen' },
      });
    });
  });
});
