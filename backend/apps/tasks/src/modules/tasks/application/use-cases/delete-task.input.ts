import type { UserRef } from '@contracts/platform';

/** Soft delete of a task. */
export interface DeleteTaskInput {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly taskId: string;
}
