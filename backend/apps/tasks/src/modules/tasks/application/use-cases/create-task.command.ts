import type { UserRef } from '@contracts/platform';

/** Creation of a task in a tenant by a user. */
export interface CreateTaskCommand {
  readonly tenantId: string;
  readonly actor: UserRef;
  readonly title: string;
  readonly description?: string;
}
