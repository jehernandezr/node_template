import type { CustomerGrant } from './customer-grant.ts';
import { CustomerGrantSource } from './customer-grant-source.ts';

/** Gives every customer no permissions: the source of a service that names none. */
export class EmptyCustomerGrantSource extends CustomerGrantSource {
  override async fetch(): Promise<CustomerGrant> {
    return { permissions: [] };
  }
}
