import { createHmac } from 'node:crypto';
import { FixedClock } from '@platform/kernel/test-utils';
import { HmacSha256Scheme } from '../hmac-sha256-scheme.ts';

const SECRET = 'shared-secret';
const BODY = Buffer.from('{"event":"payment.approved"}', 'utf8');
const hex = (content: string | Buffer, secret: string = SECRET) =>
  createHmac('sha256', secret).update(content).digest('hex');

describe('HmacSha256Scheme', () => {
  it('accepts a hex digest of the body after its prefix, identified by the signature', () => {
    const scheme = new HmacSha256Scheme({
      signatureHeader: 'x-signature',
      prefix: 'sha256=',
      encoding: 'hex',
    });
    const signature = `sha256=${hex(BODY)}`;

    expect(
      scheme.verify({ headers: { 'x-signature': signature }, body: BODY }, [
        SECRET,
      ]),
    ).toEqual({ messageId: signature, signedAt: null });
  });

  it('signs the timestamp with the body and reads the id header', () => {
    const scheme = new HmacSha256Scheme({
      signatureHeader: 'x-signature',
      encoding: 'base64',
      timestampHeader: 'x-timestamp',
      idHeader: 'x-event-id',
    });
    const signedAt = new FixedClock().now();
    const timestamp = String(signedAt.getTime() / 1000);
    const digest = createHmac('sha256', SECRET)
      .update(Buffer.concat([Buffer.from(`${timestamp}.`), BODY]))
      .digest('base64');

    expect(
      scheme.verify(
        {
          headers: {
            'x-signature': digest,
            'x-timestamp': timestamp,
            'x-event-id': 'evt-1',
          },
          body: BODY,
        },
        [SECRET],
      ),
    ).toEqual({ messageId: 'evt-1', signedAt });
  });

  it('accepts the previous secret during a rotation', () => {
    const scheme = new HmacSha256Scheme({
      signatureHeader: 'x-signature',
      encoding: 'hex',
    });

    expect(
      scheme.verify(
        { headers: { 'x-signature': hex(BODY, 'old') }, body: BODY },
        ['new', 'old'],
      ),
    ).not.toBeNull();
  });

  it('rejects a wrong digest, a missing prefix, a missing or malformed timestamp', () => {
    const plain = new HmacSha256Scheme({
      signatureHeader: 'x-signature',
      prefix: 'sha256=',
      encoding: 'hex',
    });
    const timed = new HmacSha256Scheme({
      signatureHeader: 'x-signature',
      encoding: 'hex',
      timestampHeader: 'x-timestamp',
    });

    expect(
      plain.verify(
        { headers: { 'x-signature': `sha256=${hex('other')}` }, body: BODY },
        [SECRET],
      ),
    ).toBeNull();
    expect(
      plain.verify({ headers: { 'x-signature': hex(BODY) }, body: BODY }, [
        SECRET,
      ]),
    ).toBeNull();
    expect(
      timed.verify({ headers: { 'x-signature': hex(BODY) }, body: BODY }, [
        SECRET,
      ]),
    ).toBeNull();
    expect(
      timed.verify(
        {
          headers: {
            'x-signature': hex(`soon.${BODY.toString()}`),
            'x-timestamp': 'soon',
          },
          body: BODY,
        },
        [SECRET],
      ),
    ).toBeNull();
  });
});
