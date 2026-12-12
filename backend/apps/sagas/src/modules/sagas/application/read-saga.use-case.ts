import { Injectable } from '@nestjs/common';
import { TenantSagaStatus } from '@contracts/platform';
import { SagaType, type SagaSummary } from '@contracts/sagas';
import { SagaDirectory, type TrackedSagaView } from './saga-directory.ts';
import { SagaManager } from './saga-manager.ts';
import { SagaStatus } from '../domain/saga.enum.ts';

/** Reads the status of a saga, for the user who requested it or for the service that started it. */
@Injectable()
export class ReadSagaUseCase {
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
  private static readonly TYPES: ReadonlySet<string> = new Set(
    Object.values(SagaType),
  );

  constructor(
    private readonly sagas: SagaManager,
    private readonly directory: SagaDirectory,
  ) {}

  /**
   * Reads a saga for the user who requested it.
   * @param sagaId Saga to read.
   * @param requestedBy User who asks.
   * @returns Its status, or `null` when it does not exist or someone else requested it.
   */
  async forRequester(
    sagaId: string,
    requestedBy: string,
  ): Promise<SagaSummary | null> {
    return ReadSagaUseCase.summary(await this.sagas.view(sagaId, requestedBy));
  }

  /**
   * Reads a saga by its id, whoever requested it.
   * @param sagaId Saga to read.
   * @returns Its status, or `null` when it does not exist.
   */
  async byId(sagaId: string): Promise<SagaSummary | null> {
    const entry = await this.directory.find(sagaId);
    return entry === null
      ? null
      : ReadSagaUseCase.summary(
          await this.sagas.view(sagaId, entry.requestedBy),
        );
  }

  private static summary(view: TrackedSagaView | null): SagaSummary | null {
    if (view === null || !ReadSagaUseCase.TYPES.has(view.type)) {
      return null;
    }
    return {
      sagaId: view.sagaId,
      type: view.type as SagaType,
      status: ReadSagaUseCase.STATUS[view.status],
      startedAt: view.startedAt.toISOString(),
      finishedAt: view.finishedAt?.toISOString() ?? null,
    };
  }
}
