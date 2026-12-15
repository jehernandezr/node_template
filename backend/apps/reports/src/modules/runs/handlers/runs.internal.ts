import { Injectable } from '@nestjs/common';
import {
  EraseReportsUserDataRpc,
  RestoreReportsUserDataRpc,
  type EraseReportsUserInput,
  type EraseReportsUserResult,
  type RestoreReportsUserInput,
  type RestoreReportsUserResult,
} from '@contracts/reports';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { UserErasureCycle } from '@platform/persistence';
import { RpcOutcome } from '@platform/primitives';

/** Erasing and restoring a user's data in reports, for the account deletion saga. */
@Injectable()
export class RunsInternalHandler {
  constructor(private readonly erasures: UserErasureCycle) {}

  /**
   * Internal RPC that hides a user as requester of the runs until the purge replaces it.
   * Repeating it keeps the first instant.
   * @param input User to erase.
   * @returns Since when the user is hidden.
   */
  @InternalHandler(EraseReportsUserDataRpc)
  async eraseUserData(
    input: EraseReportsUserInput,
  ): Promise<HandlerResult<EraseReportsUserResult>> {
    return {
      outcome: RpcOutcome.success(await this.erasures.erase(input.user)),
    };
  }

  /**
   * Internal RPC that shows the requester again before the purge: the compensation of `eraseUserData` in the
   * account deletion saga.
   * @param input User to restore.
   * @returns Whether the user was still hidden.
   */
  @InternalHandler(RestoreReportsUserDataRpc)
  async restoreUserData(
    input: RestoreReportsUserInput,
  ): Promise<HandlerResult<RestoreReportsUserResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.erasures.restore(input.user.userId),
      ),
    };
  }
}
