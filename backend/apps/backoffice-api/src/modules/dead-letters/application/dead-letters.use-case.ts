import { Injectable } from '@nestjs/common';
import type {
  DeadLetteredMessages,
  DeadLetterQueueList,
  DeadLetterRedrive,
} from '@contracts/platform';
import { DeadLetterQueues } from '@platform/messaging';
import { LoggerPort } from '@platform/observability';
import { DeadLetterQueueNotFoundError } from '../../../shared/errors/dead-letter-queue-not-found.error.ts';

/** A redrive an operator asks for. */
export interface DeadLetterRedriveRequest {
  readonly queue: string;
  readonly operatorId: string;
  readonly reason: string;
}

/** Lists the dead-letter queues, reads their first messages and redrives one on behalf of an operator. */
@Injectable()
export class DeadLettersUseCase {
  constructor(
    private readonly queues: DeadLetterQueues,
    private readonly logger: LoggerPort,
  ) {}

  /**
   * Every dead-letter queue with its message count.
   * @returns The queues, by name.
   */
  list(): Promise<DeadLetterQueueList> {
    return this.queues.list();
  }

  /**
   * The first messages of a queue.
   * @param queue Name of the queue.
   * @returns The messages, which stay in the queue.
   * @throws DeadLetterQueueNotFoundError if the queue does not exist.
   */
  async messages(queue: string): Promise<DeadLetteredMessages> {
    return DeadLettersUseCase.found(queue, await this.queues.peek(queue));
  }

  /**
   * Moves the messages of a queue back to its source and logs the operator and the reason.
   * @param request Queue, operator and reason.
   * @returns How many messages the move started with.
   * @throws DeadLetterQueueNotFoundError if the queue does not exist.
   */
  async redrive(request: DeadLetterRedriveRequest): Promise<DeadLetterRedrive> {
    const result = DeadLettersUseCase.found(
      request.queue,
      await this.queues.redrive(request.queue),
    );
    this.logger.info('An operator redrove a dead-letter queue', {
      queue: request.queue,
      moved: result.moved,
      operatorId: request.operatorId,
      reason: request.reason,
    });
    return result;
  }

  private static found<T>(queue: string, value: T | null): T {
    if (value === null) {
      throw new DeadLetterQueueNotFoundError(queue);
    }
    return value;
  }
}
