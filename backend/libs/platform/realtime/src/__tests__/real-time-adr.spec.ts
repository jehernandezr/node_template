import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The decision record lives with the repository docs, outside the project. */
const RECORD = join(
  __dirname,
  '../../../../../../docs/adr/0028-real-time-one-stream-per-user.md',
);

describe('real-time decision record', () => {
  const record = readFileSync(RECORD, 'utf8');

  it('closes an open connection after two consecutive failed revocation checks, as the connection does', () => {
    expect(record).toContain(
      'after two consecutive failed checks the connection ends with a retryable close',
    );
    expect(record).toContain('a successful check resets the count');
    expect(record).not.toContain('the connection continues');
  });
});
