import {
  EraseUserCall,
  SuspendUserCall,
  UserSuspensionReason,
} from '@contracts/identity';
import { EraseNotificationsUserDataCall } from '@contracts/notifications';
import { EraseReportsUserDataCall } from '@contracts/reports';
import { EraseTasksUserDataCall } from '@contracts/tasks';
import { SagaType, type DeleteAccountState } from '@contracts/sagas';
import { Saga } from '@platform/saga';

/**
 * Account deletion (habeas data). The user is suspended first; then each service erases its own data and identity
 * erases the user at the end, when no one else needs to find them. Every erase marks the user until the purge job of
 * its service deletes the data after the grace period, so each step is undone by restoring the mark: if a step fails,
 * the services restore the user in reverse order and the user is reactivated. Repeating a step changes nothing.
 * Invoices belong to the tenant and billing deletes nothing.
 */
export class DeleteAccountSaga extends Saga<DeleteAccountState> {
  readonly type = SagaType.DeleteAccount;

  protected override define(): void {
    this.step(SuspendUserCall, {
      input: (state) => ({
        userId: state.user.userId,
        reason: UserSuspensionReason.AccountDeletion,
      }),
      compensationInput: (state) => ({ userId: state.user.userId }),
    });
    this.step(EraseTasksUserDataCall, {
      input: (state) => ({ user: state.user }),
    });
    this.step(EraseNotificationsUserDataCall, {
      input: (state) => ({ user: state.user }),
    });
    this.step(EraseReportsUserDataCall, {
      input: (state) => ({ user: state.user }),
    });
    this.step(EraseUserCall, {
      input: (state) => ({ userId: state.user.userId }),
    });
  }
}
