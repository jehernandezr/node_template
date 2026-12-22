import type { SignatureCheck } from './signature-check.ts';
import { SignatureDigests } from './signature-digests.ts';
import { SignatureScheme } from './signature-scheme.ts';
import type { SignedRequest } from './signed-request.ts';

/**
 * The Standard Webhooks specification: `webhook-id`, `webhook-timestamp` and `webhook-signature` (`v1,<base64>`
 * entries separated by spaces), the content `<id>.<timestamp>.<body>` and secrets written `whsec_<base64>`.
 * It signs too, for the webhooks this platform sends.
 */
export class StandardWebhooksScheme extends SignatureScheme {
  static readonly ID_HEADER = 'webhook-id';
  static readonly TIMESTAMP_HEADER = 'webhook-timestamp';
  static readonly SIGNATURE_HEADER = 'webhook-signature';
  static readonly SECRET_PREFIX = 'whsec_';
  static readonly VERSION = 'v1';

  override verify(
    request: SignedRequest,
    secrets: readonly string[],
  ): SignatureCheck | null {
    const id = SignatureScheme.header(
      request,
      StandardWebhooksScheme.ID_HEADER,
    );
    const timestamp = SignatureScheme.header(
      request,
      StandardWebhooksScheme.TIMESTAMP_HEADER,
    );
    const signatures = SignatureScheme.header(
      request,
      StandardWebhooksScheme.SIGNATURE_HEADER,
    );
    if (id === null || timestamp === null || signatures === null) return null;
    const signedAt = SignatureScheme.unixSeconds(timestamp);
    if (signedAt === null) return null;
    const received = signatures
      .split(' ')
      .filter((entry) => entry.startsWith(`${StandardWebhooksScheme.VERSION},`))
      .map((entry) =>
        Buffer.from(
          entry.slice(StandardWebhooksScheme.VERSION.length + 1),
          'base64',
        ),
      );
    const matches = secrets.some((secret) => {
      const expected = StandardWebhooksScheme.digest(
        secret,
        id,
        timestamp,
        request.body,
      );
      return received.some((signature) =>
        SignatureDigests.equal(expected, signature),
      );
    });
    return matches ? { messageId: id, signedAt } : null;
  }

  /**
   * Signs a message to send.
   * @param secret The receiver's secret, `whsec_<base64>`.
   * @param id Message id.
   * @param signedAt Signing time.
   * @param body Raw body.
   * @returns The `webhook-signature` header value.
   */
  sign(secret: string, id: string, signedAt: Date, body: Uint8Array): string {
    const timestamp = String(Math.floor(signedAt.getTime() / 1000));
    const digest = StandardWebhooksScheme.digest(secret, id, timestamp, body);
    return `${StandardWebhooksScheme.VERSION},${digest.toString('base64')}`;
  }

  private static digest(
    secret: string,
    id: string,
    timestamp: string,
    body: Uint8Array,
  ): Buffer {
    const key = secret.startsWith(StandardWebhooksScheme.SECRET_PREFIX)
      ? Buffer.from(
          secret.slice(StandardWebhooksScheme.SECRET_PREFIX.length),
          'base64',
        )
      : Buffer.from(secret, 'base64');
    return SignatureDigests.hmacSha256(key, [`${id}.${timestamp}.`, body]);
  }
}
