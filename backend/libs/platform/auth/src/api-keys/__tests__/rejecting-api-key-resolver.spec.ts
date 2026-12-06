import type { ApiKeyResolver } from '../api-key-resolver.ts';
import { RejectingApiKeyResolver } from '../rejecting-api-key-resolver.ts';

describe('RejectingApiKeyResolver', () => {
  it('resolves every key to undefined', async () => {
    const resolver: ApiKeyResolver = new RejectingApiKeyResolver();

    await expect(resolver.resolve('abcdefgh', 'hash')).resolves.toBeUndefined();
  });
});
