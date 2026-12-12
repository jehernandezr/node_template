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
import { RpcOutcome } from '@platform/primitives';
import { EraseRequesterUseCase } from '../application/erase-requester.use-case.ts';
import { RestoreRequesterUseCase } from '../application/restore-requester.use-case.ts';

/** Erasing and restoring a user's data in reports, for the account deletion saga. */
@Injectable()
export class RunsInternalHandler {
  constructor(
    private readonly eraseRequester: EraseRequesterUseCase,
    private readonly restoreRequester: RestoreRequesterUseCase,
  ) {}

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
    const erasedAt = await this.eraseRequester.execute(input.user);
    return {
      outcome: RpcOutcome.success({
        userId: input.user.userId,
        erasedAt: erasedAt.toISOString(),
      }),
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
    const restored = await this.restoreRequester.execute(input.user.userId);
    return {
      outcome: RpcOutcome.success({ userId: input.user.userId, restored }),
    };
  }
}
