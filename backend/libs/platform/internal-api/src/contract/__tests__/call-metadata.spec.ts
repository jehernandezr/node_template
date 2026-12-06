import { Compensation } from '@contracts/platform';
import { BackoffStrategy } from '@platform/primitives';
import { CallMetadata } from '../call-metadata.ts';

function metadataOf(
  overrides: Partial<ConstructorParameters<typeof CallMetadata>[0]> = {},
): CallMetadata {
  return new CallMetadata({
    id: 'billing.reserve.v1',
    idempotent: true,
    mutating: true,
    errors: ['BILLING.FUNDS.NOT_ENOUGH'],
    compensatedBy: 'billing.release.v1',
    ...overrides,
  });
}

describe('CallMetadata', () => {
  describe('retry and time', () => {
    it('uses the defaults when the call declares nothing', () => {
      const metadata = metadataOf();

      expect(metadata.retryPolicy()).toMatchObject({
        maxAttempts: 3,
        baseMs: 100,
        maxMs: 2000,
        strategy: BackoffStrategy.EqualJitter,
      });
      expect(metadata.attemptTimeoutMs()).toBe(5000);
      expect(metadata.attempts()).toBe(3);
    });

    it('lets the call override attempts and timeout', () => {
      const metadata = metadataOf({
        retry: { maxAttempts: 5, baseMs: 10, maxMs: 40 },
        timeoutMs: 1000,
      });

      expect(metadata.attempts()).toBe(5);
      expect(metadata.attemptTimeoutMs()).toBe(1000);
      expect(metadata.callBudgetMs()).toBe(5 * 1000 + 4 * 40);
    });

    it('gives a non-idempotent call exactly one attempt', () => {
      const metadata = metadataOf({ idempotent: false });

      expect(metadata.attempts()).toBe(1);
      expect(metadata.callBudgetMs()).toBe(5000);
    });
  });

  describe('compensation', () => {
    it('returns the id of the compensating call', () => {
      expect(metadataOf().compensation()).toBe('billing.release.v1');
    });

    it.each([
      ['a read-only call', { mutating: false, compensatedBy: undefined }],
      [
        'a call declared with Compensation.None',
        { compensatedBy: Compensation.None, compensationReason: 'Final' },
      ],
    ])('returns null for %s', (_label, overrides) => {
      expect(metadataOf(overrides).compensation()).toBeNull();
    });
  });

  describe('error codes', () => {
    it('allows the declared codes and the invalid-input code', () => {
      expect([...metadataOf().allowedErrorCodes()].sort()).toEqual([
        'BILLING.FUNDS.NOT_ENOUGH',
        CallMetadata.INVALID_INPUT_CODE,
      ]);
    });
  });

  describe('service', () => {
    it('is the first segment of the call id', () => {
      expect(metadataOf().service()).toBe('billing');
      expect(CallMetadata.serviceOf('identity.users.get.v1')).toBe('identity');
    });
  });
});
