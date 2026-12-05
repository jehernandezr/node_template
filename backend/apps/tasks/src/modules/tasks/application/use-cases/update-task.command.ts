import type { UserRef } from '@contracts/platform';
import type { TaskChanges } from '../../domain/task-changes.js';

/** Change to a task, with the version the client read if it wants to avoid overwriting another change. */
export interface UpdateTaskCommand {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly taskId: string;
  readonly changes: TaskChanges;
  readonly expectedVersion?: number;
}
