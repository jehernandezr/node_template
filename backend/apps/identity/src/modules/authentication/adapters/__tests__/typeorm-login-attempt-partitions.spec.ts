import { FixedClock } from '@platform/kernel/test-utils';
import { TypeOrmLoginAttemptPartitions } from '../typeorm-login-attempt-partitions.ts';

describe('TypeOrmLoginAttemptPartitions', () => {
  const partitions = new TypeOrmLoginAttemptPartitions();
  const now = new FixedClock().now();
  const monthsAgo = (months: number): string => {
    const month = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, 1),
    );
    return `login_attempts_${month.getUTCFullYear()}${String(month.getUTCMonth() + 1).padStart(2, '0')}`;
  };

  it('expires a month only once the whole of it is older than twelve months', () => {
    expect(partitions.isExpired(monthsAgo(13), now)).toBe(true);
    expect(partitions.isExpired(monthsAgo(12), now)).toBe(false);
    expect(partitions.isExpired(monthsAgo(-1), now)).toBe(false);
  });

  it('never drops the default partition or a table it does not recognise', () => {
    expect(partitions.isExpired('login_attempts_default', now)).toBe(false);
    expect(partitions.isExpired('sessions_202001', now)).toBe(false);
  });
});
