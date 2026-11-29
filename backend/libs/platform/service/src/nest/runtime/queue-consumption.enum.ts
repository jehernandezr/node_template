/** How a process consumes the queues of its service contract. */
export enum QueueConsumption {
  /** It consumes nothing: an API or a one-off task. */
  None = 'none',
  /** It polls the queue of `QUEUE_URL`, or every queue without it: the worker. */
  Poll = 'poll',
  /** Lambda delivers it the batches of the queue of `QUEUE_URL`: a consumer function. */
  Deliveries = 'deliveries',
}
