/** Signals that end a service process: ECS stops a task with SIGTERM, a terminal with SIGINT. */
export enum TerminationSignal {
  Terminate = 'SIGTERM',
  Interrupt = 'SIGINT',
}
