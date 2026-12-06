import type { MessageDispatcherOptions } from './message-dispatcher-options.ts';
import { TenantGate } from './tenant-gate.ts';

/** Builds the tenant gate of a dispatcher from the tenant rules of its options. */
export class TenantGateFactory {
  /**
   * The gate that checks each envelope tenant against the expected one and the verifier of the options.
   * @param options Options of the dispatcher.
   * @returns The tenant gate.
   */
  static create(
    options: Pick<
      MessageDispatcherOptions,
      'expectedTenantId' | 'verifyTenant'
    >,
  ): TenantGate {
    return new TenantGate(options.expectedTenantId, options.verifyTenant);
  }
}
