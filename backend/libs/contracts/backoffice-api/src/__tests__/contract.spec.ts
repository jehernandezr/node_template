import { backofficeApiContract } from '../contract.ts';
import { BackofficeApiCall } from '../enums/identifiers.enum.ts';

describe('backofficeApiContract', () => {
  it('declares every BackofficeApiCall value exactly once', () => {
    expect(
      Object.values(backofficeApiContract.calls)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(BackofficeApiCall).sort());
  });
});
