import type { LookupAddress } from 'node:dns';
import { HttpsWebhookSender } from '../https-webhook-sender.ts';

const lookupWith = (addresses: readonly LookupAddress[]) =>
  HttpsWebhookSender.lookupOf((_hostname, callback) =>
    callback(null, addresses),
  );

const resolveWith = (
  addresses: readonly LookupAddress[],
  all: boolean,
): Promise<{ error: NodeJS.ErrnoException | null; result: unknown }> =>
  new Promise((resolve) => {
    lookupWith(addresses)('hooks.example.com', { all }, (error, result) =>
      resolve({ error, result }),
    );
  });

describe('HttpsWebhookSender', () => {
  it('lets the socket connect when every resolved address is public', async () => {
    const addresses = [
      { address: '93.184.216.34', family: 4 },
      { address: '2606:4700::1111', family: 6 },
    ];

    await expect(resolveWith(addresses, true)).resolves.toEqual({
      error: null,
      result: addresses,
    });
    await expect(resolveWith(addresses, false)).resolves.toEqual({
      error: null,
      result: '93.184.216.34',
    });
  });

  it('refuses the connection when a name resolves inside the network', async () => {
    const { error } = await resolveWith(
      [
        { address: '93.184.216.34', family: 4 },
        { address: '169.254.169.254', family: 4 },
      ],
      true,
    );

    expect(error?.code).toBe('EADDRNOTALLOWED');
  });

  it('refuses an IP literal that is not public without connecting', async () => {
    await expect(
      new HttpsWebhookSender().post({
        url: 'https://127.0.0.1/in',
        headers: {},
        body: '{}',
      }),
    ).resolves.toEqual({ status: null, error: 'address not allowed' });
  });
});
