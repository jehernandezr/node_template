/** Where a long job runs. */
export enum LongJobPlacement {
  /** In a worker that runs scheduled jobs, next to other work. */
  Worker = 'worker',
  /** In an isolated task started for it, for work that needs more memory, more time or other hardware. */
  Task = 'task',
}
