import type { CustomerGrant } from './customer-grant.ts';

/**
 * Source of truth for a customer's permissions: identity implements it in process with its `customers` facade,
 * and the other services with the internal RPC `GetCustomerPermissions`.
 */
export abstract class CustomerGrantSource {
  /**
   * Reads the permissions of a customer from its source of truth.
   * @param tenantId Business of the customer.
   * @param customerId Customer.
   * @returns The grant; empty for an unknown or inactive customer.
   */
  abstract fetch(tenantId: string, customerId: string): Promise<CustomerGrant>;
}
