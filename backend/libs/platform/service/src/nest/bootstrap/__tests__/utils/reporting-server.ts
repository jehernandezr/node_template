import { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

/** HTTP server that never opens a socket and reports the address a test gives it, as a listening server would. */
export class ReportingServer extends Server {
  constructor(private readonly reported: AddressInfo | string | null) {
    super();
  }

  /** @returns The address the test gave. */
  override address(): AddressInfo | string | null {
    return this.reported;
  }
}
