import { __nameCamel__Contract } from '../contract.ts';
import { __Name__Rpc } from '../enums/identifiers.enum.ts';

describe('__nameCamel__Contract', () => {
  it('declares every __Name__Rpc value exactly once', () => {
    expect(
      Object.values(__nameCamel__Contract.rpcs)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(__Name__Rpc).sort());
  });
});
