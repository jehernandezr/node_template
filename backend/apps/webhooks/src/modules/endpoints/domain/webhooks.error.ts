import { DomainError } from '@platform/kernel';
import { WebhooksErrorCode } from '@contracts/webhooks';

/** A webhooks rule that is not met. The HTTP status and the audience come from the contract catalog. */
export class WebhooksError extends DomainError {
  constructor(
    readonly code: WebhooksErrorCode,
    message: string = code,
    details?: Readonly<Record<string, unknown>>,
  ) {
    super(message, details);
  }

  /**
   * The endpoint does not exist in the tenant.
   * @returns The `WEBHOOKS.ENDPOINT.NOT_FOUND` error.
   */
  static endpointNotFound(): WebhooksError {
    return new WebhooksError(WebhooksErrorCode.EndpointNotFound);
  }

  /**
   * The address is not an HTTPS address on the public internet.
   * @param reason Which rule it breaks.
   * @returns The `WEBHOOKS.ENDPOINT.URL_NOT_ALLOWED` error.
   */
  static urlNotAllowed(reason: string): WebhooksError {
    return new WebhooksError(WebhooksErrorCode.UrlNotAllowed, undefined, {
      reason,
    });
  }

  /**
   * The tenant already has the most endpoints allowed.
   * @param max The limit.
   * @returns The `WEBHOOKS.ENDPOINT.LIMIT_REACHED` error.
   */
  static limitReached(max: number): WebhooksError {
    return new WebhooksError(WebhooksErrorCode.LimitReached, undefined, {
      max,
    });
  }
}
