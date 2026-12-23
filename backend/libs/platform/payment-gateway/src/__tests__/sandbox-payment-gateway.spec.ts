import { FixedClock, SequentialIdGenerator } from '@platform/kernel/test-utils';
import { PaymentGatewayErrorCode } from '../errors/payment-gateway-error-code.enum.ts';
import { IntentStatus } from '../intents/intent-status.enum.ts';
import { SandboxPaymentGateway } from '../sandbox/sandbox-payment-gateway.ts';
import { PaymentRequestSamples } from './utils/index.ts';

describe('SandboxPaymentGateway', () => {
  let gateway: SandboxPaymentGateway;

  beforeEach(() => {
    gateway = new SandboxPaymentGateway(
      new SequentialIdGenerator(),
      new FixedClock(),
      'sandbox-secret',
    );
  });

  it.each([
    [
      SandboxPaymentGateway.APPROVED.cardToken,
      IntentStatus.Approved,
      5_000_000,
    ],
    [SandboxPaymentGateway.DECLINED.cardToken, IntentStatus.Declined, 0],
    ['tok_other', IntentStatus.Error, 0],
  ])(
    'ends a card payment with token %s at once',
    async (token, status, captured) => {
      const intent = await gateway.create(
        PaymentRequestSamples.of(PaymentRequestSamples.card(token)),
      );

      expect(intent).toMatchObject({
        status,
        capturedMinor: captured,
        actionUrl: null,
      });
    },
  );

  it('keeps a PSE payment pending behind its bank page until the customer completes it', async () => {
    const intent = await gateway.create(
      PaymentRequestSamples.of(PaymentRequestSamples.pse()),
    );

    expect(intent.status).toBe(IntentStatus.Pending);
    expect(intent.actionUrl).toContain(intent.id);
    expect((await gateway.complete(intent.id)).status).toBe(
      IntentStatus.Approved,
    );
    expect((await gateway.find(intent.id)).capturedMinor).toBe(
      intent.amountMinor,
    );
  });

  it('declines a Nequi payment from the declined phone once completed', async () => {
    const intent = await gateway.create(
      PaymentRequestSamples.of(
        PaymentRequestSamples.nequi(SandboxPaymentGateway.DECLINED.phoneNumber),
      ),
    );

    expect((await gateway.complete(intent.id)).status).toBe(
      IntentStatus.Declined,
    );
  });

  it('returns the same payment for a repeated reference and refuses it for another amount', async () => {
    const request = PaymentRequestSamples.of();
    const first = await gateway.create(request);

    expect(await gateway.create(request)).toEqual(first);
    await expect(
      gateway.create({ ...request, amountMinor: 1 }),
    ).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.DuplicateReference,
    });
  });

  it('authorizes a card captured later, captures part of it and voids nothing after', async () => {
    const intent = await gateway.create({
      ...PaymentRequestSamples.of(),
      captureLater: true,
    });

    expect(intent.status).toBe(IntentStatus.Authorized);
    const captured = await gateway.capture(intent.id, 3_000_000);
    expect(captured).toMatchObject({
      status: IntentStatus.Approved,
      capturedMinor: 3_000_000,
    });
    await expect(gateway.capture(intent.id, 1)).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.InvalidTransition,
    });
  });

  it('voids an authorized card and an approved one, but not a PSE payment', async () => {
    const authorized = await gateway.create({
      ...PaymentRequestSamples.of(),
      captureLater: true,
    });
    const approved = await gateway.create(
      PaymentRequestSamples.of(undefined, 'order-2'),
    );
    const pse = await gateway.create(
      PaymentRequestSamples.of(PaymentRequestSamples.pse(), 'order-3'),
    );
    await gateway.complete(pse.id);

    expect((await gateway.void(authorized.id)).status).toBe(
      IntentStatus.Voided,
    );
    expect((await gateway.void(approved.id)).status).toBe(IntentStatus.Voided);
    await expect(gateway.void(pse.id)).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.InvalidTransition,
    });
  });

  it('refunds in parts, once per reference, until the payment is wholly refunded', async () => {
    const intent = await gateway.create(PaymentRequestSamples.of());

    const partial = await gateway.refund(intent.id, 2_000_000, 'refund-1');
    const repeated = await gateway.refund(intent.id, 2_000_000, 'refund-1');
    const rest = await gateway.refund(intent.id, 3_000_000, 'refund-2');

    expect(partial).toMatchObject({
      status: IntentStatus.Approved,
      refundedMinor: 2_000_000,
    });
    expect(repeated).toEqual(partial);
    expect(rest).toMatchObject({
      status: IntentStatus.Refunded,
      refundedMinor: 5_000_000,
    });
    await expect(
      gateway.refund(intent.id, 1, 'refund-3'),
    ).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.InvalidTransition,
    });
  });

  it('signs a notification per change that verify reads back and refuses when altered', async () => {
    const intent = await gateway.create(PaymentRequestSamples.of());
    const [notification] = gateway.notifications();

    expect(notification).toBeDefined();
    if (notification === undefined) {
      return;
    }
    expect(gateway.verify(notification)).toEqual({
      intent,
      sentAt: new FixedClock().now(),
    });
    expect(() =>
      gateway.verify({
        ...notification,
        body: notification.body.replace('approved', 'declined'),
      }),
    ).toThrow(
      expect.objectContaining({
        code: PaymentGatewayErrorCode.InvalidNotification,
      }),
    );
  });

  it('refuses an invalid request and an unknown payment', async () => {
    await expect(
      gateway.create(
        PaymentRequestSamples.of(PaymentRequestSamples.nequi('12345')),
      ),
    ).rejects.toMatchObject({ code: PaymentGatewayErrorCode.InvalidRequest });
    await expect(
      gateway.create({
        ...PaymentRequestSamples.of(PaymentRequestSamples.pse()),
        captureLater: true,
      }),
    ).rejects.toMatchObject({ code: PaymentGatewayErrorCode.InvalidRequest });
    await expect(gateway.find('missing')).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.UnknownIntent,
    });
  });
});
