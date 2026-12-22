import { createHmac } from 'node:crypto';
import { StandardWebhooksScheme } from '../standard-webhooks-scheme.ts';
import type { SignedRequest } from '../signed-request.ts';

const SECRET = `whsec_${Buffer.from('standard webhooks key').toString('base64')}`;
const VECTOR = {
  id: 'msg_p5jXN8AQM9LWM0D4loKWxJek',
  timestamp: '1614265330',
  body: '{"test": 2432232314}',
};
const EXPECTED = `v1,${createHmac(
  'sha256',
  Buffer.from(SECRET.slice('whsec_'.length), 'base64'),
)
  .update(`${VECTOR.id}.${VECTOR.timestamp}.${VECTOR.body}`)
  .digest('base64')}`;

const request = (
  signature: string,
  body: string = VECTOR.body,
): SignedRequest => ({
  headers: {
    'webhook-id': VECTOR.id,
    'webhook-timestamp': VECTOR.timestamp,
    'webhook-signature': signature,
  },
  body: Buffer.from(body, 'utf8'),
});

describe('StandardWebhooksScheme', () => {
  const scheme = new StandardWebhooksScheme();

  it('accepts the HMAC-SHA256 of `<id>.<timestamp>.<body>` under the base64 key of the secret', () => {
    expect(scheme.verify(request(EXPECTED), [SECRET])).toEqual({
      messageId: VECTOR.id,
      signedAt: new Date(Number(VECTOR.timestamp) * 1000),
    });
  });

  it('signs the same value it verifies', () => {
    expect(
      scheme.sign(
        SECRET,
        VECTOR.id,
        new Date(Number(VECTOR.timestamp) * 1000),
        Buffer.from(VECTOR.body, 'utf8'),
      ),
    ).toBe(EXPECTED);
  });

  it('finds the matching entry among several signatures and secrets', () => {
    const other = 'whsec_' + Buffer.from('another secret').toString('base64');

    expect(
      scheme.verify(request(`v1,AAAA ${EXPECTED}`), [other, SECRET]),
    ).not.toBeNull();
  });

  it('rejects a changed body, a wrong secret, another version and missing headers', () => {
    const wrong = 'whsec_' + Buffer.from('wrong').toString('base64');

    expect(
      scheme.verify(request(EXPECTED, '{"test": 1}'), [SECRET]),
    ).toBeNull();
    expect(scheme.verify(request(EXPECTED), [wrong])).toBeNull();
    expect(
      scheme.verify(request(EXPECTED.replace('v1,', 'v2,')), [SECRET]),
    ).toBeNull();
    expect(
      scheme.verify({ headers: {}, body: Buffer.alloc(0) }, [SECRET]),
    ).toBeNull();
  });

  it('rejects a timestamp that is not whole seconds', () => {
    const signed = request(EXPECTED);

    expect(
      scheme.verify(
        {
          ...signed,
          headers: { ...signed.headers, 'webhook-timestamp': '16142.5' },
        },
        [SECRET],
      ),
    ).toBeNull();
  });
});
