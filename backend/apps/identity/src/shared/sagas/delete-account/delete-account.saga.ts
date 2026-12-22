import {
  EraseUserRpc,
  SuspendUserRpc,
  UserSuspensionReason,
} from '@contracts/identity';
import { EraseFilesUserDataRpc } from '@contracts/files';
import { EraseNotificationsUserDataRpc } from '@contracts/notifications';
import { EraseReportsUserDataRpc } from '@contracts/reports';
import { EraseTasksUserDataRpc } from '@contracts/tasks';
import type { UserRef } from '@contracts/platform';
import { SagaType } from '@contracts/sagas';
import { Saga } from '@apps/sagas/engine';

/** The user whose account is deleted. */
export interface DeleteAccountState {
  user: UserRef;
}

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
    this.step(SuspendUserRpc, {
      input: (state) => ({
        userId: state.user.userId,
        reason: UserSuspensionReason.AccountDeletion,
      }),
      compensationInput: (state) => ({ userId: state.user.userId }),
    });
    this.step(EraseTasksUserDataRpc, {
      input: (state) => ({ user: state.user }),
    });
    this.step(EraseNotificationsUserDataRpc, {
      input: (state) => ({ user: state.user }),
    });
    this.step(EraseReportsUserDataRpc, {
      input: (state) => ({ user: state.user }),
    });
    this.step(EraseFilesUserDataRpc, {
      input: (state) => ({ user: state.user }),
    });
    this.step(EraseUserRpc, {
      input: (state) => ({ userId: state.user.userId }),
    });
  }
}
