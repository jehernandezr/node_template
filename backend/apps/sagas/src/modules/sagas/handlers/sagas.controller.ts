import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import {
  GetSagaRoute,
  type GetSagaRequest,
  type SagaSummary,
} from '@contracts/sagas';
import { SagaNotFoundError } from '../../../shared/errors/saga-not-found.error.ts';
import { ReadSagaUseCase } from '../application/read-saga.use-case.ts';

/** Resource of each sagas controller, the name `@Resource` receives. */
export enum SagasResource {
  Sagas = 'sagas',
}

/** HTTP route of the status of a saga the user requested. */
@Resource(SagasResource.Sagas)
export class SagasController {
  constructor(private readonly reader: ReadSagaUseCase) {}

  /**
   * Reads the status of a saga for the user who requested it.
   * @param input Saga id.
   * @param actor Signed-in user, who must have requested it.
   * @returns The saga summary.
   * @throws SagaNotFoundError `PLATFORM.RESOURCE.NOT_FOUND` if the saga does not exist or another person requested it.
   */
  @Endpoint(GetSagaRoute)
  async get(
    @Input() input: GetSagaRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<SagaSummary> {
    const summary = await this.reader.forRequester(
      input.sagaId,
      ActingUser.of(actor).userId,
    );
    if (summary === null) {
      throw new SagaNotFoundError(input.sagaId);
    }
    return summary;
  }
}
