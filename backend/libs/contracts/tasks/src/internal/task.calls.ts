import { Compensation, defineCall } from '@contracts/platform';
import { TasksCall } from '../enums/identifiers.enum.js';
import {
  EraseTasksUserInputSchema,
  EraseTasksUserResultSchema,
  ListTaskChangesInputSchema,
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
 * Anonymizes the author of a user's tasks. Runs after the saga
 * pivot: it is retried until it finishes and is not reverted.
 */
export const EraseTasksUserDataCall = defineCall({
  id: TasksCall.EraseUserData,
  input: EraseTasksUserInputSchema,
  output: EraseTasksUserResultSchema,
  idempotent: true,
  compensatedBy: Compensation.None,
  compensationReason:
    'Anonymizing is irreversible and runs after the saga pivot: it is retried until finished and is not reverted.',
  errors: [],
  timeoutMs: 6_000,
  description:
    'Anonymizes the user as author of the tasks. The tasks are kept.',
});
