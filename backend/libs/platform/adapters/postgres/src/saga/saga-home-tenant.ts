/**
 * The tenant whose shard holds every saga of the service, whatever tenant each one acts for. A service that provides it
 * keeps its saga log apart from the tenants it acts for, so a tenant that is not placed yet or is being moved does not
 * block its saga.
 */
export abstract class SagaHomeTenant {
  /** The region's platform tenant, whose shard holds the log. */
  abstract readonly tenantId: string;
}
