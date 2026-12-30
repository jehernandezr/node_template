import { Injectable } from '@nestjs/common';
import { SagaType } from '@contracts/sagas';
import { SagaManager, type SagaClass } from '@apps/sagas/engine';
import { TransactionManager } from '@platform/kernel';
import { LoggerPort } from '@platform/observability';
import { DeleteAccountSaga } from './delete-account/delete-account.saga.ts';
import { DeleteTenantSaga } from './delete-tenant/delete-tenant.saga.ts';
import { MoveTenantSaga } from './move-tenant/move-tenant.saga.ts';
import { SagaRequests, type SagaStartRequest } from './saga-requests.ts';
import { TenantOnboardingSaga } from './tenant-onboarding/tenant-onboarding.saga.ts';

/**
 * Runs identity's sagas in its own process with `SagaManager`, which writes their log directly to the saga log
 * database. A start inside a transaction waits for its commit, so a rolled back change never starts a saga; the saga
 * id is its idempotency key.
 */
@Injectable()
export class EngineSagaRequests extends SagaRequests {
  private static readonly DEFINITIONS: Readonly<
    Record<SagaType, SagaClass<never>>
  > = {
    [SagaType.TenantOnboarding]: TenantOnboardingSaga,
    [SagaType.DeleteAccount]: DeleteAccountSaga,
    [SagaType.MoveTenant]: MoveTenantSaga,
    [SagaType.DeleteTenant]: DeleteTenantSaga,
  };

  constructor(
    private readonly sagas: SagaManager,
    private readonly transactions: TransactionManager,
    private readonly logger: LoggerPort,
  ) {
    super();
  }

  override async start(start: SagaStartRequest): Promise<void> {
    const run = async (): Promise<void> => {
      await this.sagas.start(
        EngineSagaRequests.DEFINITIONS[start.saga.type] as SagaClass<unknown>,
        {
          sagaId: start.sagaId,
          tenantId: start.tenantId,
          requestedBy: start.requestedBy,
          state: start.saga.state,
          ...(start.deadlineMs === undefined
            ? {}
            : { deadlineMs: start.deadlineMs }),
        },
      );
    };
    if (!this.transactions.isInTransaction()) {
      await run();
      return;
    }
    this.transactions.afterCommit(async () => {
      try {
        await run();
      } catch (error) {
        this.logger.error('saga start failed after the commit', {
          sagaId: start.sagaId,
          type: start.saga.type,
          error,
        });
      }
    });
  }

  override isUnsettled(sagaId: string): Promise<boolean> {
    return this.sagas.isUnsettled(sagaId);
  }
}
