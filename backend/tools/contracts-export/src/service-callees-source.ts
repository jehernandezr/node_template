/** Source of the services each service calls over the internal API. */
export abstract class ServiceCalleesSource {
  /**
   * Loads the callees of the services that run as an application.
   * @param services Names of every service with a contract.
   * @returns The callees of each service that has an application; a service without one is absent.
   */
  abstract load(
    services: readonly string[],
  ): Promise<ReadonlyMap<string, readonly string[]>>;
}
