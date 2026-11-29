import type { z } from 'zod';

/** Source of the configuration schema each service validates its environment against. */
export abstract class ServiceConfigSource {
  /**
   * Loads the configuration schema of the services that run as an application.
   * @param services Names of every service with a contract.
   * @returns The schema of each service that has an application; a service without one is absent.
   */
  abstract load(
    services: readonly string[],
  ): Promise<ReadonlyMap<string, z.ZodType>>;
}
