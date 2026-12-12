import { Injectable } from '@nestjs/common';
import { SagaType, type StartSagaPayload } from '@contracts/sagas';
import { SagaManager } from './saga-manager.ts';
import { type SagaClass } from './saga.ts';
import { DeleteAccountSaga } from './sagas/delete-account/delete-account.saga.ts';
import { MoveTenantSaga } from './sagas/move-tenant/move-tenant.saga.ts';
import { TenantOnboardingSaga } from './sagas/tenant-onboarding/tenant-onboarding.saga.ts';

/**
 * Starts the saga a service asked for and runs it after the commit. The saga id is its idempotency key, so a
 * repeated start with the same id and state returns the saga already recorded.
 */
@Injectable()
export class StartSagaUseCase {
  private static readonly DEFINITIONS: Readonly<
    Record<SagaType, SagaClass<never>>
  > = {
    [SagaType.TenantOnboarding]: TenantOnboardingSaga,
    [SagaType.DeleteAccount]: DeleteAccountSaga,
    [SagaType.MoveTenant]: MoveTenantSaga,
  };

  constructor(private readonly sagas: SagaManager) {}

  /**
   * Records the saga and starts it.
   * @param start Type, id, tenant, requester, deadline and initial state.
   * @throws SagaError `IdempotencyKeyConflict` if the id was already used with another type or state.
   */
  async execute(start: StartSagaPayload): Promise<void> {
    await this.sagas.start(
      StartSagaUseCase.DEFINITIONS[start.saga.type] as SagaClass<unknown>,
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
  }
}
