import type { IncomingHttpHeaders } from 'node:http';
import { InternalHeader } from '../transport/internal-header.enum.js';

/** The part of an incoming request that `LatticeEntries` reads: its headers, which it may change. */
interface EnteringRequest {
  headers: IncomingHttpHeaders;
}

/**
 * Requests that entered through VPC Lattice, with the caller identity Lattice sent in `x-amzn-lattice-identity`. Only
 * the listener of the Lattice target port and the translator of Lattice events admit a request, before any middleware
 * runs; every other entry drops that header. The internal API controller takes the caller identity from here and
 * never from the headers, so a client that sends the header on a public entry is not authenticated by it.
 */
export class LatticeEntries {
  private readonly identities = new WeakMap<object, string>();

  /**
   * Keeps the caller identity of a request that entered through Lattice and removes the header, so nothing after the
   * entry reads it from the request.
   * @param request Incoming request as the Lattice listener receives it.
   */
  admit(request: EnteringRequest): void {
    const identity = request.headers[InternalHeader.LatticeIdentity];
    delete request.headers[InternalHeader.LatticeIdentity];
    if (typeof identity === 'string') {
      this.identities.set(request, identity);
    }
  }

  /**
   * The caller identity Lattice sent with an admitted request.
   * @param request The request the controller received.
   * @returns The identity, or `undefined` for a request that did not enter through Lattice or came without one.
   */
  identityOf(request: object): string | undefined {
    return this.identities.get(request);
  }
}
