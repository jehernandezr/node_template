import { Injectable } from '@nestjs/common';
import {
  EraseNotificationsUserDataRpc,
  RestoreNotificationsUserDataRpc,
  type EraseNotificationsUserInput,
  type EraseNotificationsUserResult,
  type RestoreNotificationsUserInput,
  type RestoreNotificationsUserResult,
} from '@contracts/notifications';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { UserErasureCycle } from '@platform/persistence';
import { RpcOutcome } from '@platform/primitives';

/** Erasing and restoring a user's notification data, for the account deletion saga. */
@Injectable()
export class PrivacyInternalHandler {
  constructor(private readonly erasures: UserErasureCycle) {}

  /**
   * Internal RPC that erases a user: nothing is sent to it until the purge deletes its data.
   * Repeating it keeps the first instant.
   * @param input User to erase.
   * @returns Since when the user is erased.
   */
  @InternalHandler(EraseNotificationsUserDataRpc)
  async eraseUserData(
    input: EraseNotificationsUserInput,
  ): Promise<HandlerResult<EraseNotificationsUserResult>> {
    return {
      outcome: RpcOutcome.success(await this.erasures.erase(input.user)),
    };
  }

  /**
   * Internal RPC that undoes the erase before the purge: the compensation of `eraseUserData` in the account
   * deletion saga.
   * @param input User to restore.
   * @returns Whether the user was still erased.
   */
  @InternalHandler(RestoreNotificationsUserDataRpc)
  async restoreUserData(
    input: RestoreNotificationsUserInput,
  ): Promise<HandlerResult<RestoreNotificationsUserResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.erasures.restore(input.user.userId),
      ),
    };
  }
}
