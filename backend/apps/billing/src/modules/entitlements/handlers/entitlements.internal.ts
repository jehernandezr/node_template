import { Injectable } from '@nestjs/common';
import {
  CheckQuotaCall,
  GetEntitlementsCall,
  SummarizeUsageCall,
  type CheckQuotaInput,
  type Entitlements,
  type GetEntitlementsInput,
  type QuotaCheck,
  type TenantBillingSummary,
} from '@contracts/billing';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { CheckQuotaUseCase } from '../application/check-quota.use-case.ts';
import { GetEntitlementsUseCase } from '../application/get-entitlements.use-case.ts';
import { SummarizeUsageUseCase } from '../application/summarize-usage.use-case.ts';

/** Entitlement, quota and billing summary reads requested by identity, the services that enforce quotas and the company console. */
@Injectable()
export class EntitlementsInternalHandler {
  constructor(
    private readonly entitlements: GetEntitlementsUseCase,
    private readonly quotas: CheckQuotaUseCase,
    private readonly summary: SummarizeUsageUseCase,
  ) {}

  /**
   * Internal call that returns the entitlements of a tenant.
   * @param input Tenant to read.
   * @returns The entitlements, or the business error.
   */
  @InternalHandler(GetEntitlementsCall)
  async getEntitlements(
    input: GetEntitlementsInput,
  ): Promise<HandlerResult<Entitlements>> {
    return {
      outcome: CallOutcome.success(
        await this.entitlements.execute(input.tenantId),
      ),
    };
  }

  /**
   * Internal call that checks a quota before consuming it.
   * @param input Tenant, metric and requested units.
   * @returns The quota check, or the business error.
   */
  @InternalHandler(CheckQuotaCall)
  async checkQuota(input: CheckQuotaInput): Promise<HandlerResult<QuotaCheck>> {
    return {
      outcome: CallOutcome.success(
        await this.quotas.execute(
          input.tenantId,
          input.metric,
          input.requested,
        ),
      ),
    };
  }

  /**
   * Internal call that summarizes the billing of a tenant for the company console.
   * @param input Tenant to read.
   * @returns Its subscription, the usage of its period and its open invoices, or the business error.
   */
  @InternalHandler(SummarizeUsageCall)
  async summarizeUsage(
    input: GetEntitlementsInput,
  ): Promise<HandlerResult<TenantBillingSummary>> {
    return {
      outcome: CallOutcome.success(await this.summary.execute(input.tenantId)),
    };
  }
}
