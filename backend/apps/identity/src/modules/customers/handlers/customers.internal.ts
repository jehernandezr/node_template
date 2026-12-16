import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  GetCustomerPermissionsRpc,
  type CustomerPermissionSet,
  type GetCustomerPermissionsInput,
} from '@contracts/identity';
import { CustomersFacade } from '../application/customers.facade.ts';

/** Internal RPCs other services call to check what a business's customer may do. */
@Injectable()
export class CustomersInternalHandler {
  constructor(private readonly customers: CustomersFacade) {}

  /**
   * Internal RPC that returns the permissions a customer has now at its business.
   * @param input Business and customer.
   * @returns The permissions; none for an unknown or inactive customer.
   */
  @InternalHandler(GetCustomerPermissionsRpc)
  async getCustomerPermissions(
    input: GetCustomerPermissionsInput,
  ): Promise<HandlerResult<CustomerPermissionSet>> {
    const permissions = await this.customers.permissionsOf(input);
    return { outcome: RpcOutcome.success({ permissions: [...permissions] }) };
  }
}
