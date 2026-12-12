import { sagasContract } from '../contract.ts';
import { SagasCall } from '../enums/identifiers.enum.ts';

describe('sagasContract', () => {
  it('declares every SagasCall value exactly once', () => {
    expect(
      Object.values(sagasContract.calls)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(SagasCall).sort());
  });
});
