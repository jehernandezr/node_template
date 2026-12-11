/**
 * The WebAuthn relying party of a deployment, taken from its web origins: the host of the first origin is the relying
 * party id, and a browser accepts a passkey only from an origin whose host is that id or below it.
 */
export class WebAuthnRelyingParty {
  private constructor(
    readonly id: string,
    readonly origins: readonly string[],
  ) {}

  /**
   * Builds the relying party of a list of web origins.
   * @param origins Web origins, such as `https://app.example.com`; the first one names the relying party.
   * @returns The relying party, or `null` if there is no origin.
   */
  static of(origins: readonly string[]): WebAuthnRelyingParty | null {
    const first = origins[0];
    if (first === undefined) {
      return null;
    }
    return new WebAuthnRelyingParty(new URL(first).hostname, origins);
  }

  /**
   * The origins a browser would refuse a passkey from, because their host is neither the relying party id nor below it.
   * @returns The refused origins, empty when every origin is accepted.
   */
  refusedOrigins(): string[] {
    return this.origins.filter((origin) => {
      const host = new URL(origin).hostname;
      return host !== this.id && !host.endsWith(`.${this.id}`);
    });
  }
}
