import { filesContract } from '../contract.ts';
import { FilesRpc } from '../enums/identifiers.enum.ts';

describe('filesContract', () => {
  it('declares every FilesRpc value exactly once', () => {
    expect(
      Object.values(filesContract.rpcs)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(FilesRpc).sort());
  });
});
