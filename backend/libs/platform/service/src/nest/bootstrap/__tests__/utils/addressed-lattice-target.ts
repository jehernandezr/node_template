import type { ServiceAddress } from '../../running-service.ts';

/** Stands for the Lattice target listener of a double application: it listens nowhere and reports a fixed address. */
export class AddressedLatticeTarget {
  readonly listened: { port: number; hostname: string }[] = [];

  constructor(private readonly address: ServiceAddress) {}

  /**
   * Records where it was asked to listen.
   * @param port Requested port.
   * @param hostname Requested interface.
   * @returns The fixed address.
   */
  listen(port: number, hostname: string): Promise<ServiceAddress> {
    this.listened.push({ port, hostname });
    return Promise.resolve(this.address);
  }
}
