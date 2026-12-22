import { FixedClock } from '@platform/kernel/test-utils';
import { InMemoryReplayGuard } from '../in-memory-replay-guard.ts';
import { SignatureVerdict } from '../signature-verdict.enum.ts';
import { SignatureVerifier } from '../signature-verifier.ts';
import { StandardWebhooksScheme } from '../standard-webhooks-scheme.ts';
import type { SignedRequest } from '../signed-request.ts';
import type { WebhookSource } from '../webhook-source.ts';

const SECRET = 'whsec_' + Buffer.from('gateway secret').toString('base64');
const scheme = new StandardWebhooksScheme();
const source: WebhookSource = {
  name: 'gateway',
  scheme,
  secrets: [SECRET],
  toleranceSeconds: 300,
};

const signedAt = (
  clock: FixedClock,
  id: string,
  offsetMs = 0,
): SignedRequest => {
  const at = new Date(clock.now().getTime() + offsetMs);
  const body = Buffer.from(`{"id":"${id}"}`, 'utf8');
  return {
    headers: {
      'webhook-id': id,
      'webhook-timestamp': String(Math.floor(at.getTime() / 1000)),
      'webhook-signature': scheme.sign(SECRET, id, at, body),
    },
    body,
  };
};

const verifierWith = (
  clock: FixedClock,
  sources: readonly WebhookSource[] = [source],
) => new SignatureVerifier(sources, new InMemoryReplayGuard(clock), clock);

describe('SignatureVerifier', () => {
  it('accepts a request signed within the tolerance and rejects it when sent again', async () => {
    const clock = new FixedClock();
    const verifier = verifierWith(clock);
    const request = signedAt(clock, 'msg-1', -299_000);

    expect(await verifier.verify('gateway', request)).toBe(
      SignatureVerdict.Accepted,
    );
    expect(await verifier.verify('gateway', request)).toBe(
      SignatureVerdict.Replayed,
    );
  });

  it('forgets a message id after twice the tolerance', async () => {
    const clock = new FixedClock();
    const verifier = verifierWith(clock);
    await verifier.verify('gateway', signedAt(clock, 'msg-1'));

    clock.advance(600_001);

    const again = signedAt(clock, 'msg-1');
    expect(await verifier.verify('gateway', again)).toBe(
      SignatureVerdict.Accepted,
    );
  });

  it('rejects a request signed too long ago or ahead of now, before remembering it', async () => {
    const clock = new FixedClock();
    const verifier = verifierWith(clock);

    expect(
      await verifier.verify('gateway', signedAt(clock, 'old', -301_000)),
    ).toBe(SignatureVerdict.OutsideWindow);
    expect(
      await verifier.verify('gateway', signedAt(clock, 'ahead', 301_000)),
    ).toBe(SignatureVerdict.OutsideWindow);
    expect(await verifier.verify('gateway', signedAt(clock, 'old'))).toBe(
      SignatureVerdict.Accepted,
    );
  });

  it('rejects a request whose signature does not match', async () => {
    const clock = new FixedClock();
    const request = signedAt(clock, 'msg-1');

    expect(
      await verifierWith(clock).verify('gateway', {
        ...request,
        body: Buffer.from('{}'),
      }),
    ).toBe(SignatureVerdict.InvalidSignature);
  });

  it('knows only its declared senders and refuses an undeclared one', async () => {
    const clock = new FixedClock();
    const verifier = verifierWith(clock);

    expect(verifier.knows('gateway')).toBe(true);
    expect(verifier.knows('other')).toBe(false);
    await expect(
      verifier.verify('other', signedAt(clock, 'msg-1')),
    ).rejects.toThrow('Webhook source other is not declared');
  });

  it('refuses a sender declared twice, without a secret or without a tolerance', () => {
    const clock = new FixedClock();

    expect(() => verifierWith(clock, [source, source])).toThrow(
      'declared twice',
    );
    expect(() => verifierWith(clock, [{ ...source, secrets: [''] }])).toThrow(
      'has no secret',
    );
    expect(() =>
      verifierWith(clock, [{ ...source, toleranceSeconds: 0 }]),
    ).toThrow();
  });
});
