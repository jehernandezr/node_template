import { Compensation, defineCall } from '@contracts/platform';
import { TasksCall } from '../enums/identifiers.enum.ts';
import {
  EraseTasksUserInputSchema,
  EraseTasksUserResultSchema,
  ListTaskChangesInputSchema,
  RestoreTasksUserInputSchema,
  RestoreTasksUserResultSchema,
  TaskChangePageSchema,
} from '../schemas/task.schema.ts';

/** Paginates the task changes of a tenant by update date. */
export const ListTaskChangesCall = defineCall({
  id: TasksCall.ListChanges,
  input: ListTaskChangesInputSchema,
  output: TaskChangePageSchema,
  idempotent: true,
  mutating: false,
  timeoutMs: 5000,
  description: 'Pages the task changes of a tenant by update date.',
});

/**
 * Hides a user as author of the tasks: the tasks show the erased author from now on, and the purge job anonymizes the
 * rows once the grace period ends. `RestoreTasksUserDataCall` undoes it before the purge.
 */
export const EraseTasksUserDataCall = defineCall({
  id: TasksCall.EraseUserData,
  input: EraseTasksUserInputSchema,
  output: EraseTasksUserResultSchema,
  idempotent: true,
  compensatedBy: TasksCall.RestoreUserData,
  errors: [],
  timeoutMs: 6_000,
  description:
    'Hides the user as author of the tasks until the purge anonymizes it. The tasks are kept.',
});

/** Shows a user that `EraseTasksUserDataCall` hid, as long as the purge has not anonymized it yet. */
export const RestoreTasksUserDataCall = defineCall({
  id: TasksCall.RestoreUserData,
  input: RestoreTasksUserInputSchema,
  output: RestoreTasksUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it shows the user again and there is nothing left to undo.',
  errors: [],
  timeoutMs: 6_000,
  description: 'Shows again the author the erase hid, before the purge.',
});
