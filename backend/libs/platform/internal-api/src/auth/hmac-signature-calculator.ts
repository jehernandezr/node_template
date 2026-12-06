import { createHmac } from 'node:crypto';
import { CanonicalJson } from '@platform/primitives';
import { InternalHeader } from '../transport/internal-header.enum.ts';
import type { SignableRequest } from './signable-request.ts';

/**
 * Computes the HMAC-SHA256 signature of a call. The signer and the authenticator
 * share it so they cannot diverge.
 *
 * The signed text joins, separated by newlines: the format version, method, path, instant,
 * body hash and the headers that change the meaning of the call
 * (tenant, actor, idempotency key and deadline). A missing header counts as
 * empty text. `traceparent` is not signed: the HTTP instrumentation of the
 * caller replaces it with its own span after the call is signed.
 */
export class HmacSignatureCalculator {
  /** Format version of the signed text. A change of the text needs a new version. */
  static readonly FORMAT_VERSION = '2';

  private static readonly SIGNED_HEADERS: readonly InternalHeader[] = [
    InternalHeader.TenantId,
    InternalHeader.ActorId,
    InternalHeader.IdempotencyKey,
    InternalHeader.Deadline,
  ];

  constructor(private readonly secret: string) {}

  /**
   * Returns the hexadecimal signature of `request` for the instant `timestampMs`.
   * @param request Method, path, body and headers to sign.
   * @param timestampMs Instant of the signature.
   * @returns The signature.
   */
  sign(request: SignableRequest, timestampMs: number): string {
    return createHmac('sha256', this.secret)
      .update(this.signedText(request, timestampMs))
      .digest('hex');
  }

  private signedText(request: SignableRequest, timestampMs: number): string {
    return [
      HmacSignatureCalculator.FORMAT_VERSION,
      request.method,
      request.path,
      String(timestampMs),
      CanonicalJson.digest(request.body),
      ...HmacSignatureCalculator.SIGNED_HEADERS.map(
        (name) => request.headers[name] ?? '',
      ),
    ].join('\n');
  }
}
