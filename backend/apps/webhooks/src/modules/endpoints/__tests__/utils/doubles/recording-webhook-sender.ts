import {
  WebhookSender,
  type WebhookRequest,
  type WebhookResponse,
} from '../../../ports/webhook-sender.ts';

/** `WebhookSender` that records each request and answers with `next`, 200 unless a test changes it. */
export class RecordingWebhookSender extends WebhookSender {
  readonly requests: WebhookRequest[] = [];
  next: WebhookResponse = { status: 200, error: null };

  override async post(request: WebhookRequest): Promise<WebhookResponse> {
    this.requests.push(request);
    return this.next;
  }
}
