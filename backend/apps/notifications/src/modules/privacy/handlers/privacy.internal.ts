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
import { EraseUserNotificationsUseCase } from '../application/use-cases/erase-user-notifications.use-case.js';
import { RestoreUserNotificationsUseCase } from '../application/use-cases/restore-user-notifications.use-case.js';

/** Erasing and restoring a user's notification data, for the account deletion saga. */
@Injectable()
export class PrivacyInternalHandler {
  constructor(
    private readonly eraseUser: EraseUserNotificationsUseCase,
    private readonly restoreUser: RestoreUserNotificationsUseCase,
  ) {}

  /**
   * Internal call that erases a user: nothing is sent to it until the purge deletes its data.
   * Repeating it keeps the first instant.
   * @param input User to erase.
   * @returns Since when the user is erased.
   */
  @InternalHandler(EraseNotificationsUserDataCall)
  async eraseUserData(
    input: EraseNotificationsUserInput,
  ): Promise<HandlerResult<EraseNotificationsUserResult>> {
    const erasedAt = await this.eraseUser.execute(input.user);
    return {
      outcome: CallOutcome.success({
        userId: input.user.userId,
        erasedAt: erasedAt.toISOString(),
      }),
    };
  }

  /**
   * Internal call that undoes the erase before the purge: the compensation of `eraseUserData` in the account
   * deletion saga.
   * @param input User to restore.
   * @returns Whether the user was still erased.
   */
  @InternalHandler(RestoreNotificationsUserDataCall)
  async restoreUserData(
    input: RestoreNotificationsUserInput,
  ): Promise<HandlerResult<RestoreNotificationsUserResult>> {
    const restored = await this.restoreUser.execute(input.user.userId);
    return {
      outcome: CallOutcome.success({ userId: input.user.userId, restored }),
    };
  }
}
