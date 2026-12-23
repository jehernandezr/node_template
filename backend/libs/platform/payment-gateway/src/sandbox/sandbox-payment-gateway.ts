import { createHash, timingSafeEqual } from 'node:crypto';
import type { Clock, IdGenerator } from '@platform/kernel';
import { PaymentGatewayError } from '../errors/payment-gateway-error.ts';
import { IntentRequests } from '../intents/intent-requests.ts';
import { IntentStatus } from '../intents/intent-status.enum.ts';
import { PaymentGateway } from '../intents/payment-gateway.ts';
import type {
  GatewayNotification,
  IntentRequest,
  PaymentIntent,
  RawNotification,
} from '../intents/payment-intent.ts';
import type { PaymentMethod } from '../intents/payment-method.ts';
import { PaymentMethodType } from '../intents/payment-method-type.enum.ts';

const CHECKSUM_HEADER = 'x-sandbox-checksum';

/** Outcome a sandbox payment ends with. */
export type SandboxOutcome =
  IntentStatus.Approved | IntentStatus.Declined | IntentStatus.Error;

interface SandboxPayment {
  intent: PaymentIntent;
  readonly request: IntentRequest;
  readonly outcome: SandboxOutcome;
  readonly refunds: Map<string, number>;
}

/**
 * Local `PaymentGateway` with the behaviour of a Colombian gateway's sandbox. A card ends at once; every other method
 * stays `Pending`, with a page to complete it, until `complete`. The outcome comes from the method: the `APPROVED`
 * card token, phone, bank or legal id is approved, the `DECLINED` ones are declined, any other card or phone fails,
 * and the Bancolombia button and Bre-B are approved. Each change of status leaves a notification signed with a
 * SHA-256 over the body and the secret in `notifications`.
 */
export class SandboxPaymentGateway extends PaymentGateway {
  static readonly APPROVED = {
    cardToken: 'tok_sandbox_approved',
    phoneNumber: '3991111111',
    bankCode: '1',
    legalId: '1000000001',
  } as const;
  static readonly DECLINED = {
    cardToken: 'tok_sandbox_declined',
    phoneNumber: '3992222222',
    bankCode: '2',
    legalId: '1000000002',
  } as const;

  private readonly payments = new Map<string, SandboxPayment>();
  private readonly byReference = new Map<string, string>();
  private readonly outbox: RawNotification[] = [];

  /**
   * @param ids Ids of the payments.
   * @param clock Time of the notifications.
   * @param secret Secret the notifications are signed with.
   * @param pageUrl Base URL of the pages a customer completes a payment in.
   */
  constructor(
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
    private readonly secret: string,
    private readonly pageUrl = 'https://sandbox.payments.invalid/pay',
  ) {
    super();
  }

  override async create(request: IntentRequest): Promise<PaymentIntent> {
    IntentRequests.check(request);
    const existingId = this.byReference.get(request.reference);
    if (existingId !== undefined) {
      const existing = this.paymentOf(existingId);
      if (
        existing.request.amountMinor !== request.amountMinor ||
        existing.request.method.type !== request.method.type
      ) {
        throw PaymentGatewayError.duplicateReference(request.reference);
      }
      return existing.intent;
    }
    const id = this.ids.next().toString();
    const outcome = SandboxPaymentGateway.outcomeOf(request.method);
    const card = request.method.type === PaymentMethodType.Card;
    const payment: SandboxPayment = {
      request,
      outcome,
      refunds: new Map(),
      intent: {
        id,
        reference: request.reference,
        amountMinor: request.amountMinor,
        capturedMinor: 0,
        refundedMinor: 0,
        currency: request.currency,
        methodType: request.method.type,
        status: IntentStatus.Pending,
        statusMessage: null,
        actionUrl:
          card || request.method.type === PaymentMethodType.Nequi
            ? null
            : `${this.pageUrl}/${id}`,
      },
    };
    this.payments.set(id, payment);
    this.byReference.set(request.reference, id);
    if (card) {
      this.settle(payment, outcome);
    }
    return payment.intent;
  }

  override async find(intentId: string): Promise<PaymentIntent> {
    return this.paymentOf(intentId).intent;
  }

  override async capture(
    intentId: string,
    amountMinor: number,
  ): Promise<PaymentIntent> {
    const payment = this.paymentOf(intentId);
    this.expect(payment, 'capture', IntentStatus.Authorized);
    if (
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0 ||
      amountMinor > payment.intent.amountMinor
    ) {
      throw PaymentGatewayError.invalidRequest(
        'capture must be a positive amount up to the authorized one',
      );
    }
    return this.change(payment, {
      status: IntentStatus.Approved,
      capturedMinor: amountMinor,
    });
  }

  override async void(intentId: string): Promise<PaymentIntent> {
    const payment = this.paymentOf(intentId);
    const voidable =
      payment.intent.status === IntentStatus.Authorized ||
      (payment.intent.status === IntentStatus.Approved &&
        payment.intent.methodType === PaymentMethodType.Card &&
        payment.intent.refundedMinor === 0);
    if (!voidable) {
      throw PaymentGatewayError.invalidTransition(
        intentId,
        'void',
        payment.intent.status,
      );
    }
    return this.change(payment, {
      status: IntentStatus.Voided,
      capturedMinor: 0,
    });
  }

  override async refund(
    intentId: string,
    amountMinor: number,
    reference: string,
  ): Promise<PaymentIntent> {
    const payment = this.paymentOf(intentId);
    if (payment.refunds.has(reference)) {
      return payment.intent;
    }
    this.expect(payment, 'refund', IntentStatus.Approved);
    const refundable =
      payment.intent.capturedMinor - payment.intent.refundedMinor;
    if (
      !Number.isSafeInteger(amountMinor) ||
      amountMinor <= 0 ||
      amountMinor > refundable
    ) {
      throw PaymentGatewayError.invalidRequest(
        `refund must be a positive amount up to ${refundable}`,
      );
    }
    payment.refunds.set(reference, amountMinor);
    const refundedMinor = payment.intent.refundedMinor + amountMinor;
    return this.change(payment, {
      refundedMinor,
      status:
        refundedMinor === payment.intent.capturedMinor
          ? IntentStatus.Refunded
          : IntentStatus.Approved,
    });
  }

  override verify(notification: RawNotification): GatewayNotification {
    const received = Buffer.from(
      notification.headers[CHECKSUM_HEADER] ?? '',
      'hex',
    );
    const expected = Buffer.from(this.checksum(notification.body), 'hex');
    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      throw PaymentGatewayError.invalidNotification('checksum does not match');
    }
    const parsed = JSON.parse(notification.body) as {
      intent: PaymentIntent;
      sentAt: string;
    };
    return { intent: parsed.intent, sentAt: new Date(parsed.sentAt) };
  }

  /**
   * Ends a pending payment as the customer would in the bank or wallet.
   * @param intentId The payment.
   * @param outcome How it ends; by default the one its method gives.
   * @returns The ended payment.
   */
  async complete(
    intentId: string,
    outcome?: SandboxOutcome,
  ): Promise<PaymentIntent> {
    const payment = this.paymentOf(intentId);
    this.expect(payment, 'complete', IntentStatus.Pending);
    return this.settle(payment, outcome ?? payment.outcome);
  }

  /**
   * The notifications sent so far, oldest first, as the service's webhook would receive them.
   * @returns The notifications.
   */
  notifications(): readonly RawNotification[] {
    return [...this.outbox];
  }

  private settle(
    payment: SandboxPayment,
    outcome: SandboxOutcome,
  ): PaymentIntent {
    if (outcome !== IntentStatus.Approved) {
      return this.change(payment, {
        status: outcome,
        statusMessage:
          outcome === IntentStatus.Declined
            ? 'declined by the issuer'
            : 'payment method failed',
      });
    }
    return payment.request.captureLater
      ? this.change(payment, { status: IntentStatus.Authorized })
      : this.change(payment, {
          status: IntentStatus.Approved,
          capturedMinor: payment.intent.amountMinor,
        });
  }

  private change(
    payment: SandboxPayment,
    change: Partial<PaymentIntent>,
  ): PaymentIntent {
    payment.intent = { ...payment.intent, ...change };
    const body = JSON.stringify({
      intent: payment.intent,
      sentAt: this.clock.now().toISOString(),
    });
    this.outbox.push({
      headers: { [CHECKSUM_HEADER]: this.checksum(body) },
      body,
    });
    return payment.intent;
  }

  private expect(
    payment: SandboxPayment,
    operation: string,
    status: IntentStatus,
  ): void {
    if (payment.intent.status !== status) {
      throw PaymentGatewayError.invalidTransition(
        payment.intent.id,
        operation,
        payment.intent.status,
      );
    }
  }

  private paymentOf(intentId: string): SandboxPayment {
    const payment = this.payments.get(intentId);
    if (payment === undefined) {
      throw PaymentGatewayError.unknownIntent(intentId);
    }
    return payment;
  }

  private checksum(body: string): string {
    return createHash('sha256').update(`${body}${this.secret}`).digest('hex');
  }

  private static outcomeOf(method: PaymentMethod): SandboxOutcome {
    const { APPROVED, DECLINED } = SandboxPaymentGateway;
    const pick = (
      value: string,
      approved: string,
      declined: string,
    ): SandboxOutcome =>
      value === approved
        ? IntentStatus.Approved
        : value === declined
          ? IntentStatus.Declined
          : IntentStatus.Error;
    switch (method.type) {
      case PaymentMethodType.Card:
        return pick(method.token, APPROVED.cardToken, DECLINED.cardToken);
      case PaymentMethodType.Nequi:
        return pick(
          method.phoneNumber,
          APPROVED.phoneNumber,
          DECLINED.phoneNumber,
        );
      case PaymentMethodType.Pse:
        return pick(method.bankCode, APPROVED.bankCode, DECLINED.bankCode);
      case PaymentMethodType.Daviplata:
        return pick(method.legalId, APPROVED.legalId, DECLINED.legalId);
      case PaymentMethodType.BancolombiaTransfer:
      case PaymentMethodType.BreB:
        return IntentStatus.Approved;
    }
  }
}
