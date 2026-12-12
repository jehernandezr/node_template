/** HTTP path of the internal RPCs. */
export class InternalApiRoute {
  /** Controller prefix, without a leading slash. */
  static readonly BASE = 'internal/calls';

  /**
   * Returns the full path of an RPC, with a leading slash. It is what gets signed.
   * @param callId RPC id.
   * @returns The path.
   */
  static pathOf(callId: string): string {
    return `/${InternalApiRoute.BASE}/${encodeURIComponent(callId)}`;
  }
}
