import type { Task as TaskView, TaskChange } from '@contracts/tasks';
import type { UserRef } from '@contracts/platform';
import { TasksDefaults } from '../../../shared/constants/tasks-defaults.constants.ts';
import type { TaskState } from '../domain/task-state.ts';
import type { Task } from '../domain/task.ts';

/** How a task goes out through the contract. Pure utility. */
export class TaskViews {
  /**
   * Builds the API view of a task.
   * @param task Current task.
   * @returns The task as the API returns it.
   */
  static of(task: Task): TaskView {
    const state = task.snapshot();
    return {
      id: state.id,
      title: state.title,
      description: state.description,
      status: state.status,
      version: state.version ?? 1,
      createdAt: state.createdAt.toISOString(),
      updatedAt: state.updatedAt.toISOString(),
      createdBy: TaskViews.authorOf(state),
    };
  }

  /**
   * The author as the task shows it: the erased author while the real one is hidden.
   * @param state Task state.
   * @returns The author to show.
   */
  static authorOf(state: TaskState): UserRef {
    return state.authorErased === true
      ? { ...TasksDefaults.erasedAuthor }
      : state.createdBy;
  }

  /**
   * Builds the change record of a task for the reports projection.
   * @param task Task, deleted or not.
   * @returns The change with its status and dates.
   */
  static change(task: Task): TaskChange {
    return {
      ...TaskViews.of(task),
      deletedAt: task.snapshot().deletedAt?.toISOString() ?? null,
    };
  }
}
