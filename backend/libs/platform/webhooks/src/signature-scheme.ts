import type { SignatureCheck } from './signature-check.ts';
import type { SignedRequest } from './signed-request.ts';

/** How one sender signs its requests: the headers it uses and the content it signs. */
export abstract class SignatureScheme {
  /**
   * Checks the request's signature against each secret, so a secret being rotated still passes.
   * @param request Headers and raw body.
   * @param secrets The sender's current secrets.
   * @returns The message id and signing time, or `null` when the headers are missing or no secret matches.
   */
  abstract verify(
    request: SignedRequest,
    secrets: readonly string[],
  ): SignatureCheck | null;

  /**
   * Reads one header as a single value.
   * @param request The request.
   * @param name Lowercase header name.
   * @returns Its first value, or `null` when absent or empty.
   */
  protected static header(request: SignedRequest, name: string): string | null {
    const raw = request.headers[name];
    const value = typeof raw === 'string' ? raw : (raw?.[0] ?? null);
    return value === null || value.trim() === '' ? null : value.trim();
  }

  /**
   * Reads a timestamp in Unix seconds.
   * @param value Header value.
   * @returns The instant, or `null` when it is not a whole number of seconds.
   */
  protected static unixSeconds(value: string): Date | null {
    return /^\d{1,12}$/.test(value) ? new Date(Number(value) * 1000) : null;
  }
}
