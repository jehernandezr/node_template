import type { z } from 'zod';

/** Source of the configuration schemas each service validates its environment against. */
export abstract class ServiceConfigSource {
  /**
   * Loads the configuration schemas of the services that run as an application.
   * @param services Names of every service with a contract.
   * @returns The schemas of each service that has an application, its own first; a service without one is absent.
   */
  abstract load(
    services: readonly string[],
  ): Promise<ReadonlyMap<string, readonly z.ZodType[]>>;
}
