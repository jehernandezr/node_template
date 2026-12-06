import { Compensation, defineCall } from '@contracts/platform';
import { TasksCall } from '../enums/identifiers.enum.js';
import {
  EraseTasksUserInputSchema,
  EraseTasksUserResultSchema,
  ListTaskChangesInputSchema,
  RestoreTasksUserInputSchema,
  RestoreTasksUserResultSchema,
  TaskChangePageSchema,
} from '../schemas/task.schema.js';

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
 * Anonymizes the author of a user's tasks and answers with the task ids it changed, which
 * `RestoreTasksUserDataCall` uses to undo it.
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
    'Anonymizes the user as author of the tasks and returns the task ids it changed. The tasks are kept.',
});

/** Gives a user back the authorship that `EraseTasksUserDataCall` replaced, in the tasks it reports. */
export const RestoreTasksUserDataCall = defineCall({
  id: TasksCall.RestoreUserData,
  input: RestoreTasksUserInputSchema,
  output: RestoreTasksUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Only runs as the compensation of the erase: it gives the authorship back and there is nothing left to undo.',
  errors: [],
  timeoutMs: 6_000,
  description:
    'Gives the user back the authorship of the tasks an erase anonymized, where it is still the erased author.',
});
