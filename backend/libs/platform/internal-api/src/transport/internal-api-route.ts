/** HTTP path of the internal calls. */
export class InternalApiRoute {
  /** Controller prefix, without a leading slash. */
  static readonly BASE = 'internal/calls';

  /**
   * Returns the full path of a call, with a leading slash. It is what gets signed.
   * @param callId Call id.
   * @returns The path.
   */
  static pathOf(callId: string): string {
    return `/${InternalApiRoute.BASE}/${encodeURIComponent(callId)}`;
  }
}
