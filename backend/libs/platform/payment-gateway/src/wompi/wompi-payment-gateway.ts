import { createHash, timingSafeEqual } from 'node:crypto';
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

/** The terms and the personal data policy a customer must accept before paying, with the tokens that prove it. */
export interface WompiTerms {
  readonly termsToken: string;
  readonly termsUrl: string;
  readonly personalDataToken: string;
  readonly personalDataUrl: string;
}

/**
 * Keys of a Wompi merchant and where its API is: `https://sandbox.wompi.co/v1` with `*_test_*` keys or
 * `https://production.wompi.co/v1` with `*_prod_*` ones. Every key but the public one is a secret.
 */
export interface WompiConfig {
  readonly baseUrl: string;
  readonly publicKey: string;
  readonly privateKey: string;
  readonly integritySecret: string;
  readonly eventsSecret: string;
  readonly timeoutMs: number;
}

const GATEWAY = 'Wompi';
const CHECKSUM_HEADER = 'x-event-checksum';
const TRANSACTION_UPDATED = 'transaction.updated';
const STATUSES: Readonly<Record<string, IntentStatus>> = {
  PENDING: IntentStatus.Pending,
  APPROVED: IntentStatus.Approved,
  DECLINED: IntentStatus.Declined,
  VOIDED: IntentStatus.Voided,
  ERROR: IntentStatus.Error,
};
const METHODS: Readonly<Record<string, PaymentMethodType>> = {
  CARD: PaymentMethodType.Card,
  NEQUI: PaymentMethodType.Nequi,
  PSE: PaymentMethodType.Pse,
  DAVIPLATA: PaymentMethodType.Daviplata,
  BANCOLOMBIA_TRANSFER: PaymentMethodType.BancolombiaTransfer,
};

interface WompiTransaction {
  readonly id: string;
  readonly reference: string;
  readonly amount_in_cents: number;
  readonly currency: string;
  readonly payment_method_type: string;
  readonly status: string;
  readonly status_message?: string | null;
  readonly payment_method?: {
    readonly extra?: { readonly async_payment_url?: string };
  };
}

interface WompiEvent {
  readonly event: string;
  readonly data: { readonly transaction: WompiTransaction };
  readonly signature: {
    readonly properties: readonly string[];
    readonly checksum: string;
  };
  readonly timestamp: number;
}

interface WompiAnswer {
  readonly status: number;
  readonly body: { readonly data?: unknown; readonly error?: unknown };
}

/**
 * `PaymentGateway` on the Wompi API (Colombia): cards, Nequi, PSE, Daviplata and the Bancolombia button. Wompi charges
 * on approval and has no refunds or later capture in its API, so those are `UNSUPPORTED`, as is Bre-B. A payment
 * carries the SHA-256 integrity signature of reference, amount, currency and integrity secret, and the customer's
 * acceptance of the terms `terms` returns. A repeated reference is looked up and returned when it is the same payment.
 */
export class WompiPaymentGateway extends PaymentGateway {
  constructor(
    private readonly config: WompiConfig,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    super();
  }

  /**
   * Reads the merchant's current terms and personal data policy, which the customer must accept before `create`.
   * @returns Their tokens and the links to show.
   */
  async terms(): Promise<WompiTerms> {
    const answer = await this.call('GET', '/merchants/info', undefined, {
      'x-merchant-public-key': this.config.publicKey,
    });
    const data = this.dataOf(answer) as {
      presigned_acceptance: { acceptance_token: string; permalink: string };
      presigned_personal_data_auth: {
        acceptance_token: string;
        permalink: string;
      };
    };
    return {
      termsToken: data.presigned_acceptance.acceptance_token,
      termsUrl: data.presigned_acceptance.permalink,
      personalDataToken: data.presigned_personal_data_auth.acceptance_token,
      personalDataUrl: data.presigned_personal_data_auth.permalink,
    };
  }

  override async create(request: IntentRequest): Promise<PaymentIntent> {
    IntentRequests.check(request);
    if (request.captureLater) {
      throw PaymentGatewayError.unsupported(GATEWAY, 'a later capture');
    }
    if (request.acceptance === null) {
      throw PaymentGatewayError.invalidRequest(
        'Wompi needs the customer to accept its terms',
      );
    }
    const method = WompiPaymentGateway.methodOf(request.method);
    const answer = await this.call('POST', '/transactions', {
      amount_in_cents: request.amountMinor,
      currency: request.currency,
      customer_email: request.customerEmail,
      reference: request.reference,
      signature: createHash('sha256')
        .update(
          `${request.reference}${request.amountMinor}${request.currency}${this.config.integritySecret}`,
        )
        .digest('hex'),
      acceptance_token: request.acceptance.termsToken,
      accept_personal_auth: request.acceptance.personalDataToken,
      payment_method_type: method.type,
      payment_method: method,
      ...(request.redirectUrl === null
        ? {}
        : { redirect_url: request.redirectUrl }),
    });
    if (answer.status === 422) {
      const existing = await this.byReference(request.reference);
      if (existing !== null) {
        if (
          existing.amountMinor !== request.amountMinor ||
          existing.methodType !== request.method.type
        ) {
          throw PaymentGatewayError.duplicateReference(request.reference);
        }
        return existing;
      }
    }
    return WompiPaymentGateway.intentOf(
      this.dataOf(answer) as WompiTransaction,
    );
  }

  override async find(intentId: string): Promise<PaymentIntent> {
    const answer = await this.call(
      'GET',
      `/transactions/${encodeURIComponent(intentId)}`,
    );
    if (answer.status === 404) {
      throw PaymentGatewayError.unknownIntent(intentId);
    }
    return WompiPaymentGateway.intentOf(
      this.dataOf(answer) as WompiTransaction,
    );
  }

  override async capture(): Promise<PaymentIntent> {
    throw PaymentGatewayError.unsupported(GATEWAY, 'a later capture');
  }

  override async void(intentId: string): Promise<PaymentIntent> {
    const answer = await this.call(
      'POST',
      `/transactions/${encodeURIComponent(intentId)}/void`,
      {},
    );
    if (answer.status === 404) {
      throw PaymentGatewayError.unknownIntent(intentId);
    }
    if (answer.status >= 400 && answer.status < 500) {
      const current = await this.find(intentId);
      throw PaymentGatewayError.invalidTransition(
        intentId,
        'void',
        current.status,
      );
    }
    this.dataOf(answer);
    return this.find(intentId);
  }

  override async refund(): Promise<PaymentIntent> {
    throw PaymentGatewayError.unsupported(GATEWAY, 'refunds through its API');
  }

  override verify(notification: RawNotification): GatewayNotification {
    let event: WompiEvent;
    try {
      event = JSON.parse(notification.body) as WompiEvent;
    } catch {
      throw PaymentGatewayError.invalidNotification('body is not JSON');
    }
    const properties = event.signature?.properties;
    if (!Array.isArray(properties) || typeof event.timestamp !== 'number') {
      throw PaymentGatewayError.invalidNotification(
        'signature or timestamp missing',
      );
    }
    const values = properties.map((path) =>
      WompiPaymentGateway.valueAt(event.data, path),
    );
    const expected = Buffer.from(
      createHash('sha256')
        .update(
          `${values.join('')}${event.timestamp}${this.config.eventsSecret}`,
        )
        .digest('hex'),
      'hex',
    );
    const received = Buffer.from(
      (
        notification.headers[CHECKSUM_HEADER] ??
        event.signature.checksum ??
        ''
      ).toLowerCase(),
      'hex',
    );
    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      throw PaymentGatewayError.invalidNotification('checksum does not match');
    }
    if (event.event !== TRANSACTION_UPDATED) {
      throw PaymentGatewayError.invalidNotification(
        `event ${event.event} is not a transaction update`,
      );
    }
    return {
      intent: WompiPaymentGateway.intentOf(event.data.transaction),
      sentAt: new Date(event.timestamp * 1000),
    };
  }

  private async byReference(reference: string): Promise<PaymentIntent | null> {
    const answer = await this.call(
      'GET',
      `/transactions?reference=${encodeURIComponent(reference)}`,
    );
    const found = this.dataOf(answer) as readonly WompiTransaction[];
    const first = found[0];
    return first === undefined ? null : WompiPaymentGateway.intentOf(first);
  }

  private async call(
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = {
      authorization: `Bearer ${this.config.privateKey}`,
    },
  ): Promise<WompiAnswer> {
    let response: Response;
    try {
      response = await this.fetcher(`${this.config.baseUrl}${path}`, {
        method,
        headers: { ...headers, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
    } catch (error) {
      throw PaymentGatewayError.gatewayUnavailable((error as Error).message);
    }
    if (response.status >= 500 || response.status === 429) {
      throw PaymentGatewayError.gatewayUnavailable(`status ${response.status}`);
    }
    const text = await response.text();
    return {
      status: response.status,
      body: text === '' ? {} : (JSON.parse(text) as WompiAnswer['body']),
    };
  }

  private dataOf(answer: WompiAnswer): unknown {
    if (answer.status === 401 || answer.status === 403) {
      throw PaymentGatewayError.gatewayUnavailable(
        `credentials refused with status ${answer.status}`,
      );
    }
    if (answer.status >= 400 || answer.body.data === undefined) {
      throw PaymentGatewayError.invalidRequest(
        JSON.stringify(answer.body.error ?? answer.status),
      );
    }
    return answer.body.data;
  }

  private static methodOf(
    method: PaymentMethod,
  ): Record<string, unknown> & { type: string } {
    switch (method.type) {
      case PaymentMethodType.Card:
        return {
          type: 'CARD',
          token: method.token,
          installments: method.installments,
        };
      case PaymentMethodType.Nequi:
        return { type: 'NEQUI', phone_number: method.phoneNumber };
      case PaymentMethodType.Pse:
        return {
          type: 'PSE',
          user_type: method.company ? 1 : 0,
          user_legal_id_type: method.legalIdType,
          user_legal_id: method.legalId,
          financial_institution_code: method.bankCode,
          payment_description: method.description,
        };
      case PaymentMethodType.Daviplata:
        return {
          type: 'DAVIPLATA',
          user_legal_id_type: method.legalIdType,
          user_legal_id: method.legalId,
          payment_description: method.description,
        };
      case PaymentMethodType.BancolombiaTransfer:
        return {
          type: 'BANCOLOMBIA_TRANSFER',
          user_type: 'PERSON',
          payment_description: method.description,
        };
      case PaymentMethodType.BreB:
        throw PaymentGatewayError.unsupported(GATEWAY, 'Bre-B payments');
    }
  }

  private static intentOf(transaction: WompiTransaction): PaymentIntent {
    const status = STATUSES[transaction.status];
    const methodType = METHODS[transaction.payment_method_type];
    if (status === undefined || methodType === undefined) {
      throw PaymentGatewayError.gatewayUnavailable(
        `unexpected transaction ${transaction.status} by ${transaction.payment_method_type}`,
      );
    }
    return {
      id: transaction.id,
      reference: transaction.reference,
      amountMinor: transaction.amount_in_cents,
      capturedMinor:
        status === IntentStatus.Approved ? transaction.amount_in_cents : 0,
      refundedMinor: 0,
      currency: transaction.currency,
      methodType,
      status,
      statusMessage: transaction.status_message ?? null,
      actionUrl: transaction.payment_method?.extra?.async_payment_url ?? null,
    };
  }

  private static valueAt(data: unknown, path: string): string {
    const value = path
      .split('.')
      .reduce<unknown>(
        (node, key) =>
          node !== null && typeof node === 'object'
            ? (node as Record<string, unknown>)[key]
            : undefined,
        data,
      );
    return value === undefined || value === null ? '' : String(value);
  }
}
