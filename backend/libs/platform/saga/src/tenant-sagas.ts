import {
  TenantSagaDirection,
  TenantSagaLimits,
  TenantSagaStatus,
  type TenantDirectoryRef,
  type TenantSagas as TenantSagasView,
} from '@contracts/platform';
import { SagaStatus, StepDirection } from './saga.enum.ts';
import type { SagaInstance } from './saga-instance.ts';
import type { SagaStore } from './saga-store.ts';

/**
 * The sagas of a tenant that have not finished in one service, read from its shard: the answer of the
 * `<service>.sagas.list-unsettled.v1` call the company console reads.
 */
export class TenantSagas {
  private static readonly STATUS: Readonly<
    Record<SagaStatus, TenantSagaStatus>
  > = {
    [SagaStatus.Running]: TenantSagaStatus.Running,
    [SagaStatus.Suspended]: TenantSagaStatus.Suspended,
    [SagaStatus.Compensating]: TenantSagaStatus.Compensating,
    [SagaStatus.Completed]: TenantSagaStatus.Completed,
    [SagaStatus.Compensated]: TenantSagaStatus.Compensated,
    [SagaStatus.CompensationFailed]: TenantSagaStatus.CompensationFailed,
    [SagaStatus.RequiresIntervention]: TenantSagaStatus.RequiresIntervention,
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
  async unsettled(ref: TenantDirectoryRef): Promise<TenantSagasView> {
    const instances = await this.store
      .forTenant(ref.tenantId)
      .unsettled(TenantSagaLimits.maxListed);
    return {
      tenantId: ref.tenantId,
      sagas: instances.map((instance) => TenantSagas.view(instance)),
    };
  }

  private static view(
    instance: SagaInstance,
  ): TenantSagasView['sagas'][number] {
    return {
      sagaId: instance.id,
      type: instance.type,
      status: TenantSagas.STATUS[instance.status],
      direction: TenantSagas.DIRECTION[instance.direction],
      currentStep: instance.currentStep,
      attempts: instance.attempts,
      lastErrorCode: instance.lastErrorCode,
      startedAt: instance.createdAt.toISOString(),
      updatedAt: instance.updatedAt.toISOString(),
    };
  }
}
