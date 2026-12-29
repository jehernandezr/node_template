import {
  GetRegionSagaRoute,
  ListRegionSagasRoute,
} from '@contracts/backoffice-api';
import type {
  GetSagaRequest,
  RegionSagas as RegionSagasView,
  SagaDetail,
} from '@contracts/sagas';
import { Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { RegionSagas } from '../ports/region-sagas.ts';

/** HTTP routes of the sagas of the region: the unfinished ones and one with its steps. */
@Resource(BackofficeApiResource.Sagas)
export class SagasController {
  constructor(private readonly sagas: RegionSagas) {}

  /**
   * Lists the unfinished sagas of every company.
   * @returns The sagas with their company, newest first.
   */
  @Endpoint(ListRegionSagasRoute)
  listRegionSagas(): Promise<RegionSagasView> {
    return this.sagas.list();
  }

  /**
   * Reads a saga with its trace and its steps.
   * @param input Saga id.
   * @returns The saga.
   */
  @Endpoint(GetRegionSagaRoute)
  getRegionSaga(@Input() input: GetSagaRequest): Promise<SagaDetail> {
    return this.sagas.describe(input.sagaId);
  }
}
