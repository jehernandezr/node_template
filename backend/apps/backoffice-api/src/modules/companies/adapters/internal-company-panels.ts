import { Injectable } from '@nestjs/common';
import type {
  CompanyBilling,
  CompanyPage,
  CompanyProfile,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';
import {
  BillingErrorCode,
  billingContract,
  BillingTenantDirectoryDescribeRpc,
  SummarizeUsageRpc,
} from '@contracts/billing';
import {
  GetTenantRpc,
  identityContract,
  IdentityErrorCode,
  IdentityTenantDirectoryDescribeRpc,
  ListTenantsRpc,
} from '@contracts/identity';
import {
  notificationsContract,
  NotificationsTenantDirectoryDescribeRpc,
} from '@contracts/notifications';
import {
  reportsContract,
  ReportsTenantDirectoryDescribeRpc,
} from '@contracts/reports';
import {
  tasksContract,
  TasksTenantDirectoryDescribeRpc,
} from '@contracts/tasks';
import {
  sagasContract,
  SagasTenantDirectoryDescribeRpc,
  SagasTenantSagasRpc,
} from '@contracts/sagas';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { RpcOutcomeKind } from '@platform/primitives';
import { CompanyNotFoundError } from '../../../shared/errors/company-not-found.error.ts';
import { PeerUnavailableError } from '../../../shared/errors/peer-unavailable.error.ts';
import { CompanyPanels, type CompanyFilter } from '../ports/company-panels.ts';

/**
 * Reads the company list from identity, the placements through the describe call every service answers, the unsettled
 * sagas from the sagas service and the billing summary from billing.
 */
@Injectable()
export class InternalCompanyPanels extends CompanyPanels {
  private static readonly SERVICES = [
    {
      service: identityContract.service,
      describe: IdentityTenantDirectoryDescribeRpc,
    },
    {
      service: billingContract.service,
      describe: BillingTenantDirectoryDescribeRpc,
    },
    {
      service: notificationsContract.service,
      describe: NotificationsTenantDirectoryDescribeRpc,
    },
    {
      service: reportsContract.service,
      describe: ReportsTenantDirectoryDescribeRpc,
    },
    {
      service: tasksContract.service,
      describe: TasksTenantDirectoryDescribeRpc,
    },
    {
      service: sagasContract.service,
      describe: SagasTenantDirectoryDescribeRpc,
    },
  ] as const;

  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** {@inheritDoc CompanyPanels.companies} */
  override async companies(filter: CompanyFilter): Promise<CompanyPage> {
    const outcome = await this.client.call(ListTenantsRpc, filter, {
      idempotencyKey: this.ids.next().toString(),
    });
    if (outcome.kind !== RpcOutcomeKind.Success) {
      throw new PeerUnavailableError(ListTenantsRpc.id, outcome.kind);
    }
    return outcome.value;
  }

  /** {@inheritDoc CompanyPanels.company} */
  override async company(tenantId: string): Promise<CompanyProfile> {
    const outcome = await this.client.call(
      GetTenantRpc,
      { tenantId },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind === RpcOutcomeKind.Success) {
      return { available: true, tenant: outcome.value };
    }
    if (
      outcome.kind === RpcOutcomeKind.BusinessError &&
      outcome.code === IdentityErrorCode.TenantNotFound
    ) {
      throw new CompanyNotFoundError(tenantId);
    }
    return { available: false, tenant: null };
  }

  /** {@inheritDoc CompanyPanels.placements} */
  override placements(tenantId: string): Promise<CompanyServicePlacement[]> {
    return Promise.all(
      InternalCompanyPanels.SERVICES.map(async ({ service, describe }) => {
        const outcome = await this.client.call(
          describe,
          { tenantId },
          { idempotencyKey: this.ids.next().toString() },
        );
        return outcome.kind === RpcOutcomeKind.Success
          ? { service, available: true, placement: outcome.value.placement }
          : { service, available: false, placement: null };
      }),
    );
  }

  /** {@inheritDoc CompanyPanels.sagas} */
  override async sagas(tenantId: string): Promise<CompanyServiceSagas[]> {
    const outcome = await this.client.call(
      SagasTenantSagasRpc,
      { tenantId },
      { idempotencyKey: this.ids.next().toString() },
    );
    const service = sagasContract.service;
    return [
      outcome.kind === RpcOutcomeKind.Success
        ? { service, available: true, sagas: outcome.value.sagas }
        : { service, available: false, sagas: [] },
    ];
  }

  /** {@inheritDoc CompanyPanels.billing} */
  override async billing(tenantId: string): Promise<CompanyBilling> {
    const outcome = await this.client.call(
      SummarizeUsageRpc,
      { tenantId },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind === RpcOutcomeKind.Success) {
      return { available: true, summary: outcome.value };
    }
    const noSubscription =
      outcome.kind === RpcOutcomeKind.BusinessError &&
      outcome.code === BillingErrorCode.SubscriptionNotFound;
    return { available: noSubscription, summary: null };
  }
}
