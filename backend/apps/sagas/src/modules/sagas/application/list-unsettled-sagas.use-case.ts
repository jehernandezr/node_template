import { Injectable } from '@nestjs/common';
import {
  TenantSagaDirection,
  TenantSagaLimits,
  TenantSagaStatus,
  type TenantDirectoryRef,
  type TenantSagas as TenantSagasView,
} from '@contracts/platform';
import {
  SagaStepStatus,
  type RegionSaga,
  type RegionSagas,
  type SagaDetailLookup,
  type SagaStep,
} from '@contracts/sagas';
import { TraceContextCodec } from '@platform/observability';
import { SagaStatus, StepDirection, StepStatus } from '../domain/saga.enum.ts';
import type { SagaInstance, StepLogEntry } from './saga-instance.ts';
import { SagaStore } from './saga-store.ts';

/**
 * Lists the sagas that have not finished, of one tenant for the company console or of the whole region for the
 * backoffice, and describes one saga with its step journal.
 */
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

  private static readonly STEP_STATUS: Readonly<
    Record<StepStatus, SagaStepStatus>
  > = {
    [StepStatus.Dispatched]: SagaStepStatus.Dispatched,
    [StepStatus.Succeeded]: SagaStepStatus.Succeeded,
    [StepStatus.Failed]: SagaStepStatus.Failed,
    [StepStatus.Uncertain]: SagaStepStatus.Uncertain,
  };

  constructor(private readonly store: SagaStore) {}

  /**
   * Lists the unfinished sagas of every tenant.
   * @returns Sagas that are neither completed nor compensated, newest first, at most `TenantSagaLimits.maxListed`.
   */
  async region(): Promise<RegionSagas> {
    const instances = await this.store.unsettledInRegion(
      TenantSagaLimits.maxListed,
    );
    return {
      sagas: instances.map((instance) =>
        ListUnsettledSagasUseCase.regional(instance),
      ),
    };
  }

  /**
   * Describes a saga with its trace and its step journal.
   * @param sagaId Saga to read.
   * @returns The saga, or `null` inside when it does not exist.
   */
  async describe(sagaId: string): Promise<SagaDetailLookup> {
    const found = await this.store.get(sagaId);
    if (found === null) {
      return { saga: null };
    }
    const steps = await this.store.runIn(found, () => this.store.steps(sagaId));
    return {
      saga: {
        ...ListUnsettledSagasUseCase.regional(found),
        traceId:
          TraceContextCodec.parseTraceparent(found.context?.traceparent)
            ?.traceId ?? null,
        steps: steps.map((entry) => ListUnsettledSagasUseCase.step(entry)),
      },
    };
  }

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

  private static regional(instance: SagaInstance): RegionSaga {
    return {
      ...ListUnsettledSagasUseCase.view(instance),
      tenantId: instance.tenantId,
    };
  }

  private static step(entry: StepLogEntry): SagaStep {
    return {
      stepIndex: entry.stepIndex,
      call: entry.callId,
      direction: ListUnsettledSagasUseCase.DIRECTION[entry.direction],
      status: ListUnsettledSagasUseCase.STEP_STATUS[entry.status],
      errorCode: entry.errorCode,
      startedAt: entry.startedAt.toISOString(),
      finishedAt: entry.finishedAt?.toISOString() ?? null,
    };
  }
}
