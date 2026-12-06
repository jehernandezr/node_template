import { Injectable } from '@nestjs/common';
import {
  EraseNotificationsUserDataCall,
  RestoreNotificationsUserDataCall,
  type EraseNotificationsUserInput,
  type EraseNotificationsUserResult,
  type RestoreNotificationsUserInput,
  type RestoreNotificationsUserResult,
} from '@contracts/notifications';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { DispatchFacade } from '../../dispatch/index.js';
import { InboxFacade } from '../../inbox/index.js';
import { PreferencesFacade } from '../../preferences/index.js';

/** Erasing and restoring a user's notification data, for the account deletion saga. */
@Injectable()
export class PrivacyInternalHandler {
  constructor(
    private readonly inbox: InboxFacade,
    private readonly preferences: PreferencesFacade,
    private readonly dispatch: DispatchFacade,
  ) {}

  /**
   * Internal call that deletes the inbox, deliveries and preferences of a user.
   * Repeating it changes nothing: nothing of the user remains.
   * @param input User to erase.
   * @returns How many rows were deleted.
   */
  @InternalHandler(EraseNotificationsUserDataCall)
  async eraseUserData(
    input: EraseNotificationsUserInput,
  ): Promise<HandlerResult<EraseNotificationsUserResult>> {
    const deliveries = await this.dispatch.eraseUser(input.user);
    const notifications = await this.inbox.erase(input.user);
    const preferences = await this.preferences.erase(input.user);
    return {
      outcome: CallOutcome.success({
        userId: input.user.userId,
        affectedRows:
          deliveries.length + notifications.length + preferences.length,
        erased: { deliveries, notifications, preferences },
      }),
    };
  }

  /**
   * Internal call that puts back what the erase deleted: the compensation of `eraseUserData` in the account deletion
   * saga. A row that already exists is kept, so repeating it inserts nothing.
   * @param input User and the rows the erase returned.
   * @returns How many rows were inserted.
   */
  @InternalHandler(RestoreNotificationsUserDataCall)
  async restoreUserData(
    input: RestoreNotificationsUserInput,
  ): Promise<HandlerResult<RestoreNotificationsUserResult>> {
    const deliveries = await this.dispatch.restoreUser(
      input.user,
      input.erased.deliveries,
    );
    const notifications = await this.inbox.restore(
      input.user,
      input.erased.notifications,
    );
    const preferences = await this.preferences.restore(
      input.user,
      input.erased.preferences,
    );
    return {
      outcome: CallOutcome.success({
        userId: input.user.userId,
        affectedRows: deliveries + notifications + preferences,
      }),
    };
  }
}
