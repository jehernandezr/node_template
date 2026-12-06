import {
  EraseUserCall,
  IdentitySaga,
  SuspendUserCall,
} from '@contracts/identity';
import { EraseNotificationsUserDataCall } from '@contracts/notifications';
import { EraseReportsUserDataCall } from '@contracts/reports';
import { EraseTasksUserDataCall } from '@contracts/tasks';
import { SagaDefinition, type SagaFlow } from '@platform/saga';
import { UserSuspensionReason } from '../../../../../shared/enums/user-suspension-reason.enum.js';
import type { UserRef } from '../../../../../shared/types/user-ref.type.js';

/** The user that requested deleting their account. */
export interface DeleteAccountState {
  readonly user: UserRef;
}

/**
 * Account deletion (habeas data). Suspending is the only reversible step and goes first; from the pivot each
 * service deletes its own data, and repeating a step changes nothing. Identity deletes the user at the end, when no one
 * else needs to find them. Invoices belong to the tenant and billing deletes nothing.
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
      .pivot()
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
