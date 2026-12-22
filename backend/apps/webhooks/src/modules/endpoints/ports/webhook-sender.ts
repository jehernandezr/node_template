/** What a POST to an endpoint got: its HTTP status, or why there was none. */
export interface WebhookResponse {
  readonly status: number | null;
  readonly error: string | null;
}

/** A signed POST to an endpoint, ready to send. */
export interface WebhookRequest {
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string;
}

/** Sends a delivery to an endpoint over HTTPS, only to public addresses and without following redirects. */
export abstract class WebhookSender {
  /**
   * Posts a delivery.
   * @param request Address, headers and body.
   * @returns The answer; a refused address, a timeout or a network failure is an error, never thrown.
   */
  abstract post(request: WebhookRequest): Promise<WebhookResponse>;
}
