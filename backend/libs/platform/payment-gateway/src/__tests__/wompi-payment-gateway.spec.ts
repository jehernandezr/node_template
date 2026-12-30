import { createHash } from 'node:crypto';
import { FixedClock } from '@platform/kernel/test-utils';
import { PaymentGatewayErrorCode } from '../errors/payment-gateway-error-code.enum.ts';
import { IntentStatus } from '../intents/intent-status.enum.ts';
import { PaymentMethodType } from '../intents/payment-method-type.enum.ts';
import type { WompiConfig } from '../wompi/wompi-payment-gateway.ts';
import { WompiPaymentGateway } from '../wompi/wompi-payment-gateway.ts';
import { PaymentRequestSamples, WompiStub } from './utils/index.ts';

describe('WompiPaymentGateway', () => {
  const config: WompiConfig = {
    baseUrl: 'https://sandbox.wompi.co/v1',
    publicKey: 'public-key',
    privateKey: 'private-key',
    integritySecret: 'integrity-secret',
    eventsSecret: 'events-secret',
    timeoutMs: 1000,
  };
  const transaction = {
    id: '1234-1700000000-00001',
    reference: 'order-1',
    amount_in_cents: 5_000_000,
    currency: 'COP',
    payment_method_type: 'PSE',
    status: 'PENDING',
    status_message: null,
    payment_method: {
      extra: { async_payment_url: 'https://bank.example.com/pay' },
    },
  };
  let stub: WompiStub;
  let gateway: WompiPaymentGateway;

  beforeEach(() => {
    stub = new WompiStub();
    gateway = new WompiPaymentGateway(config, stub.fetch);
  });

  it('creates a transaction with the integrity signature and the acceptance tokens, and maps its answer', async () => {
    stub.on('POST /transactions', { status: 201, body: { data: transaction } });

    const intent = await gateway.create(
      PaymentRequestSamples.of(PaymentRequestSamples.pse()),
    );

    expect(intent).toEqual({
      id: transaction.id,
      reference: 'order-1',
      amountMinor: 5_000_000,
      capturedMinor: 0,
      refundedMinor: 0,
      currency: 'COP',
      methodType: PaymentMethodType.Pse,
      status: IntentStatus.Pending,
      statusMessage: null,
      actionUrl: 'https://bank.example.com/pay',
    });
    expect(stub.requests[0]).toMatchObject({
      headers: { authorization: 'Bearer private-key' },
      body: {
        amount_in_cents: 5_000_000,
        reference: 'order-1',
        signature: createHash('sha256')
          .update('order-15000000COPintegrity-secret')
          .digest('hex'),
        acceptance_token: 'terms-token',
        accept_personal_auth: 'data-token',
        payment_method_type: 'PSE',
        payment_method: {
          type: 'PSE',
          user_type: 0,
          financial_institution_code: '1',
        },
      },
    });
  });

  it('returns the earlier transaction for a repeated reference and refuses it for another amount', async () => {
    stub
      .on('POST /transactions', {
        status: 422,
        body: { error: { type: 'INPUT_VALIDATION_ERROR' } },
      })
      .on('GET /transactions?reference=order-1', {
        status: 200,
        body: { data: [transaction] },
      });

    const same = await gateway.create(
      PaymentRequestSamples.of(PaymentRequestSamples.pse()),
    );

    expect(same.id).toBe(transaction.id);
    await expect(
      gateway.create({
        ...PaymentRequestSamples.of(PaymentRequestSamples.pse()),
        amountMinor: 1,
      }),
    ).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.DuplicateReference,
    });
  });

  it('reads an unknown transaction as UNKNOWN_INTENT and an outage as retryable', async () => {
    stub.on('GET /transactions/broken', { status: 503, body: {} });

    await expect(gateway.find('missing')).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.UnknownIntent,
    });
    await expect(gateway.find('broken')).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.GatewayUnavailable,
      retryable: true,
    });
  });

  it('refuses what Wompi does not offer and a payment without accepted terms', async () => {
    await expect(gateway.capture()).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.Unsupported,
    });
    await expect(gateway.refund()).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.Unsupported,
    });
    await expect(
      gateway.create({ ...PaymentRequestSamples.of(), captureLater: true }),
    ).rejects.toMatchObject({ code: PaymentGatewayErrorCode.Unsupported });
    await expect(
      gateway.create(
        PaymentRequestSamples.of({
          type: PaymentMethodType.BreB,
          description: 'Order 1',
        }),
      ),
    ).rejects.toMatchObject({ code: PaymentGatewayErrorCode.Unsupported });
    await expect(
      gateway.create({ ...PaymentRequestSamples.of(), acceptance: null }),
    ).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.InvalidRequest,
    });
    expect(stub.requests).toHaveLength(0);
  });

  it('voids an approved card and refuses the void Wompi rejects', async () => {
    const card = {
      ...transaction,
      id: 'card-1',
      payment_method_type: 'CARD',
      status: 'APPROVED',
    };
    stub
      .on('POST /transactions/card-1/void', {
        status: 201,
        body: { data: { status: 'APPROVED' } },
      })
      .on('GET /transactions/card-1', {
        status: 200,
        body: { data: { ...card, status: 'VOIDED' } },
      })
      .on('POST /transactions/pse-1/void', {
        status: 422,
        body: { error: { type: 'INPUT_VALIDATION_ERROR' } },
      })
      .on('GET /transactions/pse-1', {
        status: 200,
        body: { data: { ...transaction, id: 'pse-1' } },
      });

    expect((await gateway.void('card-1')).status).toBe(IntentStatus.Voided);
    await expect(gateway.void('pse-1')).rejects.toMatchObject({
      code: PaymentGatewayErrorCode.InvalidTransition,
    });
  });

  it('verifies an event by the checksum of its listed properties, timestamp and events secret', () => {
    const timestamp = Math.floor(new FixedClock().now().getTime() / 1000);
    const approved = { ...transaction, status: 'APPROVED' };
    const checksum = createHash('sha256')
      .update(`${approved.id}APPROVED5000000${timestamp}events-secret`)
      .digest('hex');
    const event = {
      event: 'transaction.updated',
      data: { transaction: approved },
      signature: {
        properties: [
          'transaction.id',
          'transaction.status',
          'transaction.amount_in_cents',
        ],
        checksum,
      },
      timestamp,
    };
    const body = JSON.stringify(event);

    const notification = gateway.verify({
      headers: { 'x-event-checksum': checksum.toUpperCase() },
      body,
    });

    expect(notification.intent).toMatchObject({
      status: IntentStatus.Approved,
      capturedMinor: 5_000_000,
    });
    expect(notification.sentAt).toEqual(new FixedClock().now());
    expect(() =>
      gateway.verify({
        headers: {},
        body: body.replace('APPROVED', 'DECLINED'),
      }),
    ).toThrow(
      expect.objectContaining({
        code: PaymentGatewayErrorCode.InvalidNotification,
      }),
    );
    expect(() => gateway.verify({ headers: {}, body: '{' })).toThrow(
      expect.objectContaining({
        code: PaymentGatewayErrorCode.InvalidNotification,
      }),
    );
  });

  it('reads the terms the customer accepts with the public key', async () => {
    stub.on('GET /merchants/info', {
      status: 200,
      body: {
        data: {
          presigned_acceptance: {
            acceptance_token: 'terms',
            permalink: 'https://wompi.example/terms.pdf',
          },
          presigned_personal_data_auth: {
            acceptance_token: 'data',
            permalink: 'https://wompi.example/data.pdf',
          },
        },
      },
    });

    expect(await gateway.terms()).toEqual({
      termsToken: 'terms',
      termsUrl: 'https://wompi.example/terms.pdf',
      personalDataToken: 'data',
      personalDataUrl: 'https://wompi.example/data.pdf',
    });
    expect(stub.requests[0]?.headers['x-merchant-public-key']).toBe(
      'public-key',
    );
  });
});
