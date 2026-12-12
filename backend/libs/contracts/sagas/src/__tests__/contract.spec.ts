import { sagasContract } from '../contract.ts';
import { SagasRpc } from '../enums/identifiers.enum.ts';

describe('sagasContract', () => {
  it('declares every SagasRpc value exactly once', () => {
    expect(
      Object.values(sagasContract.rpcs)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(SagasRpc).sort());
  });
});
