import { Injectable } from '@nestjs/common';
import type { TenantDirectoryRef, TenantSagas } from '@contracts/platform';
import {
  DescribeSagaRpc,
  GetSagaRpc,
  InterveneSagaRpc,
  ListRegionSagasRpc,
  SagasTenantSagasRpc,
  type GetSagaRequest,
  type InterveneSagaRequest,
  type RegionSagas,
  type SagaDetailLookup,
  type SagaInterventionResult,
  type SagaLookup,
} from '@contracts/sagas';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RpcOutcome } from '@platform/primitives';
import { InterveneSagaUseCase } from '../application/intervene-saga.use-case.ts';
import { ListUnsettledSagasUseCase } from '../application/list-unsettled-sagas.use-case.ts';
import { ReadSagaUseCase } from '../application/read-saga.use-case.ts';

/**
 * Internal RPCs of the sagas service: one saga by its id, the unsettled sagas of a tenant or of the region, one saga
 * with its steps and an operator's decision on a stopped one.
 */
@Injectable()
export class SagasInternalHandler {
  constructor(
    private readonly reader: ReadSagaUseCase,
    private readonly unsettled: ListUnsettledSagasUseCase,
    private readonly intervention: InterveneSagaUseCase,
  ) {}

  /**
   * Retries, compensates or resolves a stopped saga of a tenant, for the company console.
   * @param input Tenant, saga, decision and reason.
   * @returns The saga's status afterwards.
   */
  @InternalHandler(InterveneSagaRpc)
  async interveneSaga(
    input: InterveneSagaRequest,
  ): Promise<HandlerResult<SagaInterventionResult>> {
    return {
      outcome: RpcOutcome.success(await this.intervention.execute(input)),
    };
  }

  /**
   * Reads a saga by its id, for the service that started it.
   * @param input Saga id.
   * @returns The saga, or `null` inside when it does not exist.
   */
  @InternalHandler(GetSagaRpc)
  async getSaga(input: GetSagaRequest): Promise<HandlerResult<SagaLookup>> {
    return {
      outcome: RpcOutcome.success({
        saga: await this.reader.byId(input.sagaId),
      }),
    };
  }

  /**
   * Lists the sagas of a tenant that have not finished, for the company console.
   * @param input Tenant to read.
   * @returns Its unsettled sagas, newest first.
   */
  @InternalHandler(SagasTenantSagasRpc)
  async listUnsettled(
    input: TenantDirectoryRef,
  ): Promise<HandlerResult<TenantSagas>> {
    return {
      outcome: RpcOutcome.success(await this.unsettled.execute(input)),
    };
  }

  /**
   * Lists the unfinished sagas of every tenant, for the backoffice.
   * @returns The sagas with their tenant, newest first.
   */
  @InternalHandler(ListRegionSagasRpc)
  async listRegion(): Promise<HandlerResult<RegionSagas>> {
    return { outcome: RpcOutcome.success(await this.unsettled.region()) };
  }

  /**
   * Reads a saga with its trace and steps, for the backoffice.
   * @param input Saga id.
   * @returns The saga, or `null` inside when it does not exist.
   */
  @InternalHandler(DescribeSagaRpc)
  async describeSaga(
    input: GetSagaRequest,
  ): Promise<HandlerResult<SagaDetailLookup>> {
    return {
      outcome: RpcOutcome.success(await this.unsettled.describe(input.sagaId)),
    };
  }
}
