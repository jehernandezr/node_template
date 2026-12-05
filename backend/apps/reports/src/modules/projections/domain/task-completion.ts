import { TaskStatus } from '@contracts/tasks';

/** Which status counts as a completed task in the reports. Pure utility. */
export class TaskCompletion {
  /**
   * Tells whether a task status counts as done.
   * @param status Task status.
   * @returns `true` when done.
   */
  static isDone(status: TaskStatus): boolean {
    return status === TaskStatus.Done;
  }
}
