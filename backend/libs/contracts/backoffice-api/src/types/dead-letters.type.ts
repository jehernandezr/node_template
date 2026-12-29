/** A dead-letter queue, by the name of its source queue. */
export interface DeadLetterQueueRequest {
  queue: string;
}

/** A redrive an operator asks for, with its reason. */
export interface RedriveDeadLetterQueueRequest {
  queue: string;
  reason: string;
}
