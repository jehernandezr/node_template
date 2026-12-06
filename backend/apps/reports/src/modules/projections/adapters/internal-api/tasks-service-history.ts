import { Injectable } from '@nestjs/common';
import type { Page } from '@contracts/platform';
import { ListTaskChangesCall, type TaskChange } from '@contracts/tasks';
import { InternalClient } from '@platform/internal-api';
import { IdGenerator } from '@platform/kernel';
import { CallOutcomeKind } from '@platform/primitives';
import { PeerUnavailableError } from '../../../../shared/errors/peer-unavailable.error.js';
import { TaskHistory } from '../../domain/ports/task-history.js';

/** Task history through the `tasks.tasks.list-changes.v1` call. */
@Injectable()
export class TasksServiceHistory extends TaskHistory {
  constructor(
    private readonly client: InternalClient,
    private readonly ids: IdGenerator,
  ) {
    super();
  }

  /** @throws PeerUnavailableError if tasks does not respond: the backfill continues on the next run. */
  override async page(
    tenantId: string,
    after: string | undefined,
    limit: number,
  ): Promise<Page<TaskChange>> {
    const outcome = await this.client.call(
      ListTaskChangesCall,
      { tenantId, limit, ...(after === undefined ? {} : { after }) },
      { idempotencyKey: this.ids.next().toString() },
    );
    if (outcome.kind !== CallOutcomeKind.Success) {
      throw new PeerUnavailableError(ListTaskChangesCall.id, outcome.kind);
    }
    return outcome.value;
  }
}
