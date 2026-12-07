import { ActingUser } from '@platform/auth';
import type { Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import {
  GetSagaRoute,
  IdentitySaga,
  IdentitySagaStatus,
  type GetSagaRequest,
  type SagaSummary,
} from '@contracts/identity';
import { SagaStatus, TrackedSagas } from '@platform/saga';
import { IdentityResource } from '../../../shared/enums/identity-resource.enum.ts';
import { IdentityError } from '../../../shared/errors/identity.error.ts';

/** HTTP route of the state of a saga the user requested. */
@Resource(IdentityResource.Sagas)
export class SagasController {
  /** The identity contract cannot import the saga platform: it repeats its states. */
  private static readonly STATUS: Readonly<
    Record<SagaStatus, IdentitySagaStatus>
  > = {
    [SagaStatus.Running]: IdentitySagaStatus.Running,
    [SagaStatus.Suspended]: IdentitySagaStatus.Suspended,
    [SagaStatus.Compensating]: IdentitySagaStatus.Compensating,
    [SagaStatus.Completed]: IdentitySagaStatus.Completed,
    [SagaStatus.Compensated]: IdentitySagaStatus.Compensated,
    [SagaStatus.CompensationFailed]: IdentitySagaStatus.CompensationFailed,
    [SagaStatus.RequiresIntervention]: IdentitySagaStatus.RequiresIntervention,
  };
  private static readonly TYPES: ReadonlySet<string> = new Set(
    Object.values(IdentitySaga),
  );

  constructor(private readonly sagas: TrackedSagas) {}

  /**
   * Reads the state of a saga.
   * @param input Saga id.
   * @param actor Signed-in user, who must have requested it.
   * @returns The saga summary.
   * @throws IdentityError `PLATFORM.RESOURCE.NOT_FOUND` if the saga does not exist, is not an identity saga or another
   *   person requested it.
   */
  @Endpoint(GetSagaRoute)
  async get(
    @Input() input: GetSagaRequest,
    @CurrentActor() actor: Actor | undefined,
  ): Promise<SagaSummary> {
    const view = await this.sagas.view(
      input.sagaId,
      ActingUser.of(actor).userId,
    );
    if (view === undefined || !SagasController.TYPES.has(view.type)) {
      throw IdentityError.notFound();
    }
    return {
      sagaId: view.sagaId,
      saga: view.type as IdentitySaga,
      status: SagasController.STATUS[view.status],
      startedAt: view.startedAt.toISOString(),
      finishedAt: view.finishedAt?.toISOString() ?? null,
    };
  }
}
