import { Injectable } from '@nestjs/common';
import { CustomerGrantSource, type CustomerGrant } from '@platform/auth';
import { CustomersFacade } from '../../modules/customers/index.ts';

/** In-process source of truth for customer permissions: `customers` computes them. */
@Injectable()
export class CustomersFacadeGrantSource extends CustomerGrantSource {
  constructor(private readonly customers: CustomersFacade) {
    super();
  }

  /** The permissions the customer has now at its business; none for an unknown or inactive customer. */
  override async fetch(
    tenantId: string,
    customerId: string,
  ): Promise<CustomerGrant> {
    return {
      permissions: [
        ...(await this.customers.permissionsOf({ tenantId, customerId })),
      ],
    };
  }
}
