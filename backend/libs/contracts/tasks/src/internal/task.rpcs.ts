import { Compensation, defineRpc } from '@contracts/platform';
import { TasksRpc } from '../enums/identifiers.enum.ts';
import {
  EraseTasksUserInputSchema,
  EraseTasksUserResultSchema,
  ListTaskChangesInputSchema,
  RestoreTasksUserInputSchema,
  RestoreTasksUserResultSchema,
  TaskChangePageSchema,
} from '../schemas/task.schema.ts';

/** Paginates the task changes of a tenant by update date. */
export const ListTaskChangesRpc = defineRpc({
  id: TasksRpc.ListChanges,
  input: ListTaskChangesInputSchema,
  output: TaskChangePageSchema,
  idempotent: true,
  mutating: false,
  timeoutMs: 5000,
  description: 'Pages the task changes of a tenant by update date.',
});

/**
 * Hides a user as author of the tasks: the tasks show the erased author from now on, and the purge job anonymizes the
 * rows once the grace period ends. `RestoreTasksUserDataRpc` undoes it before the purge.
 */
export const EraseTasksUserDataRpc = defineRpc({
  id: TasksRpc.EraseUserData,
  input: EraseTasksUserInputSchema,
  output: EraseTasksUserResultSchema,
  idempotent: true,
  compensatedBy: TasksRpc.RestoreUserData,
  errors: [],
  timeoutMs: 6_000,
  description:
    'Hides the user as author of the tasks until the purge anonymizes it. The tasks are kept.',
});

/** Shows a user that `EraseTasksUserDataRpc` hid, as long as the purge has not anonymized it yet. */
export const RestoreTasksUserDataRpc = defineRpc({
  id: TasksRpc.RestoreUserData,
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
