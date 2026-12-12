import { Injectable } from '@nestjs/common';
import {
  CloseAccountRpc,
  OpenAccountRpc,
  type BillingAccountClosed,
  type BillingAccountResult,
  type CloseBillingAccountInput,
  type OpenBillingAccountInput,
} from '@contracts/billing';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { CloseBillingAccountUseCase } from '../application/close-billing-account.use-case.ts';
import { OpenBillingAccountUseCase } from '../application/open-billing-account.use-case.ts';

/**
 * Opening and closing of the billing account, the billing steps in the tenant signup saga.
 */
@Injectable()
export class AccountsInternalHandler {
  constructor(
    private readonly opening: OpenBillingAccountUseCase,
    private readonly closing: CloseBillingAccountUseCase,
  ) {}

  /**
   * Internal RPC that opens the billing account of a tenant.
   * @param input Tenant whose account opens.
   * @returns The opened account, or the business error.
   */
  @InternalHandler(OpenAccountRpc)
  async openAccount(
    input: OpenBillingAccountInput,
  ): Promise<HandlerResult<BillingAccountResult>> {
    return {
      outcome: RpcOutcome.success(await this.opening.execute(input.tenantId)),
    };
  }

  /**
   * Internal RPC that closes the billing account of a tenant, the compensation of opening it.
   * @param input Tenant whose account closes.
   * @returns The closed account, or the business error.
   */
  @InternalHandler(CloseAccountRpc)
  async closeAccount(
    input: CloseBillingAccountInput,
  ): Promise<HandlerResult<BillingAccountClosed>> {
    return {
      outcome: RpcOutcome.success(await this.closing.execute(input.tenantId)),
    };
  }
}
