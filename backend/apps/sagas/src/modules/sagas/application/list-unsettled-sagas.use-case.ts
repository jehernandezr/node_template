import { Injectable } from '@nestjs/common';
import {
  TenantSagaDirection,
  TenantSagaLimits,
  TenantSagaStatus,
  type TenantDirectoryRef,
  type TenantSagas as TenantSagasView,
} from '@contracts/platform';
import { SagaStatus, StepDirection } from '../domain/saga.enum.ts';
import type { SagaInstance } from './saga-instance.ts';
import { SagaStore } from './saga-store.ts';

/** Lists the sagas of a tenant that have not finished: the answer of the list-unsettled RPC the company console reads. */
@Injectable()
export class ListUnsettledSagasUseCase {
  /** The status the company console reads for each engine status. */
  static readonly STATUS: Readonly<Record<SagaStatus, TenantSagaStatus>> = {
    [SagaStatus.Running]: TenantSagaStatus.Running,
    [SagaStatus.Suspended]: TenantSagaStatus.Suspended,
    [SagaStatus.Compensating]: TenantSagaStatus.Compensating,
    [SagaStatus.Completed]: TenantSagaStatus.Completed,
    [SagaStatus.Compensated]: TenantSagaStatus.Compensated,
    [SagaStatus.CompensationFailed]: TenantSagaStatus.CompensationFailed,
    [SagaStatus.RequiresIntervention]: TenantSagaStatus.RequiresIntervention,
    [SagaStatus.Resolved]: TenantSagaStatus.Resolved,
  };

  private static readonly DIRECTION: Readonly<
    Record<StepDirection, TenantSagaDirection>
  > = {
    [StepDirection.Forward]: TenantSagaDirection.Forward,
    [StepDirection.Compensate]: TenantSagaDirection.Compensate,
  };

  constructor(private readonly store: SagaStore) {}

  /**
   * Lists the unfinished sagas of a tenant.
   * @param ref Tenant to read.
   * @returns Its sagas that are neither completed nor compensated, newest first, at most `TenantSagaLimits.maxListed`.
   */
  async execute(ref: TenantDirectoryRef): Promise<TenantSagasView> {
    const instances = await this.store
      .forTenant(ref.tenantId)
      .unsettled(TenantSagaLimits.maxListed);
    return {
      tenantId: ref.tenantId,
      sagas: instances.map((instance) =>
        ListUnsettledSagasUseCase.view(instance),
      ),
    };
  }

  private static view(
    instance: SagaInstance,
  ): TenantSagasView['sagas'][number] {
    return {
      sagaId: instance.id,
      type: instance.type,
      status: ListUnsettledSagasUseCase.STATUS[instance.status],
      direction: ListUnsettledSagasUseCase.DIRECTION[instance.direction],
      currentStep: instance.currentStep,
      attempts: instance.attempts,
      lastErrorCode: instance.lastErrorCode,
      startedAt: instance.createdAt.toISOString(),
      updatedAt: instance.updatedAt.toISOString(),
    };
  }
}
