import { InternalHeader } from '../../transport/internal-header.enum.ts';
import { LatticeEntries } from '../lattice-entries.ts';

const IDENTITY =
  'Principal=arn:aws:sts::123456789012:assumed-role/nt-dev-tasks-api-task/s1; Type=AWS_IAM';

describe('LatticeEntries', () => {
  it('keeps the identity of an admitted request and removes its header', () => {
    const entries = new LatticeEntries();
    const request = {
      headers: { [InternalHeader.LatticeIdentity]: IDENTITY, accept: '*/*' },
    };

    entries.admit(request);

    expect(entries.identityOf(request)).toBe(IDENTITY);
    expect(request.headers).toEqual({ accept: '*/*' });
  });

  it('gives no identity for a request it did not admit, even with the header', () => {
    const entries = new LatticeEntries();
    const request = { headers: { [InternalHeader.LatticeIdentity]: IDENTITY } };

    expect(entries.identityOf(request)).toBeUndefined();
  });

  it('gives no identity for an admitted request without the header', () => {
    const entries = new LatticeEntries();
    const request = { headers: {} };

    entries.admit(request);

    expect(entries.identityOf(request)).toBeUndefined();
  });
});
