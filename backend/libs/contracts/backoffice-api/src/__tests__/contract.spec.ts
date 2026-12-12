import { backofficeApiContract } from '../contract.ts';
import { BackofficeApiRpc } from '../enums/identifiers.enum.ts';

describe('backofficeApiContract', () => {
  it('declares every BackofficeApiRpc value exactly once', () => {
    expect(
      Object.values(backofficeApiContract.rpcs)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(BackofficeApiRpc).sort());
  });
});
