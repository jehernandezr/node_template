import type { Abstract, Provider, Type } from '@nestjs/common';
import { InternalClient } from '../client/internal-client.ts';
import { ContractRegistry } from '../contract/contract-registry.ts';
import { InternalRouter } from '../server/internal-router.ts';
import { LatticeEntries } from '../server/lattice-entries.ts';
import { Transport } from '../transport/transport.ts';
import { InternalApiClientProviders } from './internal-api-client.providers.ts';
import { InternalApiContractProviders } from './internal-api-contract.providers.ts';
import type { ResolvedInternalApiExtras } from './internal-api-module-options.ts';
import { InternalApiServerProviders } from './internal-api-server.providers.ts';

/** Providers of the internal API module and what it exports. */
export class InternalApiProviders {
  /**
   * Wires the router, the client and the signer of the internal API over the given store and signer adapters.
   * @param extras Store and signer adapters.
   * @returns The providers.
   */
  static build(extras: ResolvedInternalApiExtras): Provider[] {
    return [
      ...InternalApiContractProviders.build(),
      ...InternalApiServerProviders.build(extras),
      ...InternalApiClientProviders.build(extras.transport),
    ];
  }

  /**
   * Lists the tokens the internal API exports.
   * @returns The tokens.
   */
  static exports(): Array<Abstract<unknown> | Type<unknown>> {
    return [
      InternalClient,
      InternalRouter,
      Transport,
      ContractRegistry,
      LatticeEntries,
    ];
  }
}
