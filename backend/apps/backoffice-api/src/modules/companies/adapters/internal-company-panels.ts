import { Injectable } from '@nestjs/common';
import type {
  CompanyBilling,
  CompanyPage,
  CompanyServicePlacement,
  CompanyServiceSagas,
} from '@contracts/backoffice-api';
import {
  BillingErrorCode,
  billingContract,
  BillingTenantDirectoryDescribeCall,
  SummarizeUsageCall,
} from '@contracts/billing';
import {
  identityContract,
  IdentityTenantDirectoryDescribeCall,
  ListTenantsCall,
} from '@contracts/identity';
import {
  notificationsContract,
  NotificationsTenantDirectoryDescribeCall,
} from '@contracts/notifications';
import {
  reportsContract,
  ReportsTenantDirectoryDescribeCall,
} from '@contracts/reports';
import {
  tasksContract,
  TasksTenantDirectoryDescribeCall,
} from '@contracts/tasks';
import {
  sagasContract,
  SagasTenantDirectoryDescribeCall,
  SagasTenantSagasCall,
} from '@contracts/sagas';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { CallOutcomeKind } from '@platform/primitives';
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
      describe: IdentityTenantDirectoryDescribeCall,
    },
    {
      service: billingContract.service,
      describe: BillingTenantDirectoryDescribeCall,
    },
    {
      service: notificationsContract.service,
      describe: NotificationsTenantDirectoryDescribeCall,
    },
    {
      service: reportsContract.service,
      describe: ReportsTenantDirectoryDescribeCall,
    },
    {
      service: tasksContract.service,
      describe: TasksTenantDirectoryDescribeCall,
    },
    {
      service: sagasContract.service,
      describe: SagasTenantDirectoryDescribeCall,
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
    const outcome = await this.client.call(ListTenantsCall, filter, {
      idempotencyKey: this.ids.next().toString(),
    });
    if (outcome.kind !== CallOutcomeKind.Success) {
      throw new PeerUnavailableError(ListTenantsCall.id, outcome.kind);
    }
    return outcome.value;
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
        return outcome.kind === CallOutcomeKind.Success
          ? { service, available: true, placement: outcome.value.placement }
          : { service, available: false, placement: null };
      }),
    );
  }

  /** {@inheritDoc CompanyPanels.sagas} */
  override async sagas(tenantId: string): Promise<CompanyServiceSagas[]> {
    const outcome = await this.client.call(
      SagasTenantSagasCall,
      { tenantId },
      { idempotencyKey: this.ids.next().toString() },
    );
    const service = sagasContract.service;
    return [
      outcome.kind === CallOutcomeKind.Success
        ? { service, available: true, sagas: outcome.value.sagas }
        : { service, available: false, sagas: [] },
    ];
  }

  /** {@inheritDoc CompanyPanels.billing} */
  override async billing(tenantId: string): Promise<CompanyBilling> {
    const outcome = await this.client.call(
      SummarizeUsageCall,
      { tenantId },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind === CallOutcomeKind.Success) {
      return { available: true, summary: outcome.value };
    }
    const noSubscription =
      outcome.kind === CallOutcomeKind.BusinessError &&
      outcome.code === BillingErrorCode.SubscriptionNotFound;
    return { available: noSubscription, summary: null };
  }
}
