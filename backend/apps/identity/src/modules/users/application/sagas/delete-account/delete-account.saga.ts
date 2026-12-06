import {
  EraseUserCall,
  IdentitySaga,
  SuspendUserCall,
} from '@contracts/identity';
import { EraseNotificationsUserDataCall } from '@contracts/notifications';
import { EraseReportsUserDataCall } from '@contracts/reports';
import { EraseTasksUserDataCall } from '@contracts/tasks';
import { SagaDefinition, type SagaFlow } from '@platform/saga';
import { UserSuspensionReason } from '../../../../../shared/enums/user-suspension-reason.enum.ts';
import type { UserRef } from '../../../../../shared/types/user-ref.type.ts';

/** The user that requested deleting their account. */
export interface DeleteAccountState {
  readonly user: UserRef;
}

/**
 * Account deletion (habeas data). The user is suspended first; then each service erases its own data and identity
 * erases the user at the end, when no one else needs to find them. Every erase marks the user until the purge job of
 * its service deletes the data after the grace period, so each step is undone by restoring the mark: if a step fails,
 * the services restore the user in reverse order and the user is reactivated. Repeating a step changes nothing.
 * Invoices belong to the tenant and billing deletes nothing.
 */
export class DeleteAccountSaga extends SagaDefinition<DeleteAccountState> {
  readonly type = IdentitySaga.DeleteAccount;

  protected override define(flow: SagaFlow<DeleteAccountState>): void {
    flow
      .step(SuspendUserCall)
      .input((state) => ({
        userId: state.user.userId,
        reason: UserSuspensionReason.AccountDeletion,
      }))
      .compensationInput((state) => ({ userId: state.user.userId }))
      .step(EraseTasksUserDataCall)
      .input((state) => ({ user: state.user }))
      .step(EraseNotificationsUserDataCall)
      .input((state) => ({ user: state.user }))
      .step(EraseReportsUserDataCall)
      .input((state) => ({ user: state.user }))
      .step(EraseUserCall)
      .input((state) => ({ userId: state.user.userId }));
  }
}
