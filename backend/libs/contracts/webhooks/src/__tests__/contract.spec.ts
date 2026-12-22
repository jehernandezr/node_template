import { webhooksContract } from '../contract.ts';
import { WebhooksRpc } from '../enums/identifiers.enum.ts';

describe('webhooksContract', () => {
  it('declares every WebhooksRpc value exactly once', () => {
    expect(
      Object.values(webhooksContract.rpcs)
        .map((call) => call.id)
        .sort(),
    ).toEqual(Object.values(WebhooksRpc).sort());
  });
});
