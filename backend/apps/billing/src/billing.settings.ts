import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { BillingWebhookSource } from '@contracts/billing';
import { AppConfig, RootSettings } from '@platform/config';
import { StandardWebhooksScheme, type WebhookSource } from '@platform/webhooks';
import type { BillingConfig } from './billing.config.ts';

/** Billing's validated, typed configuration, to inject into use cases and adapters instead of `AppConfig`. */
@Injectable()
export class BillingSettings extends RootSettings<BillingConfig> {
  private static readonly NOTICE_TOLERANCE_SECONDS = 300;

  constructor(config: AppConfig) {
    super(config);
  }

  /**
   * The payment provider as a webhook sender. Without `BILLING_PAYMENT_WEBHOOK_SECRET` its secret is a random one
   * nobody holds, so every notice is refused.
   * @returns The sender of the signed payment notices.
   */
  webhookSources(): readonly WebhookSource[] {
    const configured = this.values.BILLING_PAYMENT_WEBHOOK_SECRET?.reveal();
    return [
      {
        name: BillingWebhookSource.PaymentProvider,
        scheme: new StandardWebhooksScheme(),
        secrets: [configured ?? `whsec_${randomBytes(32).toString('base64')}`],
        toleranceSeconds: BillingSettings.NOTICE_TOLERANCE_SECONDS,
      },
    ];
  }
}
