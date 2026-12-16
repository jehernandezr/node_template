import type { CustomerActor } from '../actor/actor.ts';
import type { CustomerGrant } from './customer-grant.ts';

/** Delivers the permissions of a business's customer: the check that business code uses. */
export abstract class CustomerAccessResolver {
  /**
   * Resolves the permissions of a customer, from the cache or from its source.
   * @param tenantId Business of the customer.
   * @param customerId Customer.
   * @returns The grant.
   * @throws AuthenticationError (`PLATFORM.DEPENDENCY.UNAVAILABLE`) if there is no way to compute it.
   */
  abstract resolve(
    tenantId: string,
    customerId: string,
  ): Promise<CustomerGrant>;

  /**
   * Whether the business gave the customer a permission.
   * @param actor Customer of the request.
   * @param permission Key of the business catalog, such as `orders:place`.
   * @returns `true` if the customer has it now.
   * @throws AuthenticationError (`PLATFORM.DEPENDENCY.UNAVAILABLE`) if there is no way to compute it.
   */
  async has(actor: CustomerActor, permission: string): Promise<boolean> {
    const grant = await this.resolve(actor.tenantId, actor.customerId);
    return grant.permissions.includes(permission);
  }
}
