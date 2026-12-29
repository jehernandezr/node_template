/** A dead-letter queue of the region and how many messages it holds. */
export interface DeadLetterQueueSummary {
  /** Logical name of the queue, the one the topology gives it. */
  queue: string;
  /** Approximate count of the messages it holds. */
  messages: number;
}

/** The dead-letter queues of the region. */
export interface DeadLetterQueueList {
  queues: DeadLetterQueueSummary[];
}

/** A message held in a dead-letter queue, read without taking it out. */
export interface DeadLetteredMessage {
  messageId: string;
  /** Type of the envelope, `null` when the body is not one. */
  type: string | null;
  /** Error it was dead-lettered with, `null` when the queue's redrive policy moved it. */
  error: string | null;
  /** Code of that error, when there was one. */
  errorCode: string | null;
  /** Times it was received before it landed here. */
  receiveCount: number;
  sentAt: string;
}

/** The first messages held in a dead-letter queue. */
export interface DeadLetteredMessages {
  queue: string;
  messages: DeadLetteredMessage[];
}

/** The messages a redrive moved back to their source queue. */
export interface DeadLetterRedrive {
  queue: string;
  /** Approximate count of the messages the move started with. */
  moved: number;
}
