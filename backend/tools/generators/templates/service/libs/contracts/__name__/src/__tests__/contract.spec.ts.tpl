import { __nameCamel__Contract } from '../contract.js';
import { __Name__Call } from '../enums/identifiers.enum.js';

describe('__nameCamel__Contract', () => {
  it('declares every __Name__Call value exactly once', () => {
    expect(
      Object.values(__nameCamel__Contract.calls)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(__Name__Call).sort());
  });
});
