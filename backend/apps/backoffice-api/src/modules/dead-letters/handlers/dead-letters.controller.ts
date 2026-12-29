import {
  ListDeadLetteredMessagesRoute,
  ListDeadLetterQueuesRoute,
  RedriveDeadLetterQueueRoute,
  type DeadLetterQueueRequest,
  type RedriveDeadLetterQueueRequest,
} from '@contracts/backoffice-api';
import type {
  DeadLetteredMessages,
  DeadLetterQueueList,
  DeadLetterRedrive,
} from '@contracts/platform';
import { ActingUser, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { BackofficeApiResource } from '../../../shared/enums/backoffice-api-resource.enum.ts';
import { DeadLettersUseCase } from '../application/dead-letters.use-case.ts';

/** HTTP routes of the dead-letter queues: the list, the first messages of one and its redrive. */
@Resource(BackofficeApiResource.DeadLetters)
export class DeadLettersController {
  constructor(private readonly deadLetters: DeadLettersUseCase) {}

  /**
   * Every dead-letter queue of the region, so an operator sees where messages piled up.
   * @returns The queues with their message counts.
   */
  @Endpoint(ListDeadLetterQueuesRoute)
  listDeadLetterQueues(): Promise<DeadLetterQueueList> {
    return this.deadLetters.list();
  }

  /**
   * Reads the first messages of a queue.
   * @param input Queue.
   * @returns The messages.
   */
  @Endpoint(ListDeadLetteredMessagesRoute)
  listDeadLetteredMessages(
    @Input() input: DeadLetterQueueRequest,
  ): Promise<DeadLetteredMessages> {
    return this.deadLetters.messages(input.queue);
  }

  /**
   * Redrives a queue on behalf of the operator.
   * @param input Queue and reason.
   * @param actor Operator, authenticated with a backoffice token.
   * @returns How many messages the move started with.
   */
  @Endpoint(RedriveDeadLetterQueueRoute)
  redriveDeadLetterQueue(
    @Input() input: RedriveDeadLetterQueueRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<DeadLetterRedrive> {
    return this.deadLetters.redrive({
      queue: input.queue,
      operatorId: ActingUser.of(actor).userId,
      reason: input.reason,
    });
  }
}
