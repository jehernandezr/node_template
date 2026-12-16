import type { CustomerGrant } from '../../access/customer-grant.ts';
import { CustomerGrantSource } from '../../access/customer-grant-source.ts';

/** Test source of customer permissions: returns the permissions set per customer and counts the calls. */
export class FakeCustomerGrantSource extends CustomerGrantSource {
  /** When set, every call fails with this error. */
  failure: Error | undefined;

  private readonly grants = new Map<string, readonly string[]>();
  private fetched = 0;

  override async fetch(
    tenantId: string,
    customerId: string,
  ): Promise<CustomerGrant> {
    this.fetched += 1;
    if (this.failure !== undefined) {
      throw this.failure;
    }
    return { permissions: this.grants.get(`${tenantId}:${customerId}`) ?? [] };
  }

  /**
   * Sets the permissions returned for a customer.
   * @param tenantId Business of the customer.
   * @param customerId Customer.
   * @param permissions Its permissions.
   */
  set(
    tenantId: string,
    customerId: string,
    permissions: readonly string[],
  ): void {
    this.grants.set(`${tenantId}:${customerId}`, permissions);
  }

  /** Number of times `fetch` was called. */
  get fetchCount(): number {
    return this.fetched;
  }
}
