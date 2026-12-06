import { InternalHeader } from '@platform/internal-api';
import { HttpHeader } from '../http-header.enum.ts';

describe('HttpHeader', () => {
  it('leaves the VPC Lattice identity header to InternalHeader, its one definition', () => {
    expect(Object.values(HttpHeader)).not.toContain(
      InternalHeader.LatticeIdentity,
    );
  });
});
