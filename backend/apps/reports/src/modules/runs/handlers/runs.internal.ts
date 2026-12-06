import { Injectable } from '@nestjs/common';
import {
  EraseReportsUserDataCall,
  RestoreReportsUserDataCall,
  type EraseReportsUserInput,
  type EraseReportsUserResult,
  type RestoreReportsUserInput,
  type RestoreReportsUserResult,
} from '@contracts/reports';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { CallOutcome } from '@platform/primitives';
import { EraseRequesterUseCase } from '../application/use-cases/erase-requester.use-case.js';
import { RestoreRequesterUseCase } from '../application/use-cases/restore-requester.use-case.js';

/** Erasing and restoring a user's data in reports, for the account deletion saga. */
@Injectable()
export class RunsInternalHandler {
  constructor(
    private readonly eraseRequester: EraseRequesterUseCase,
    private readonly restoreRequester: RestoreRequesterUseCase,
  ) {}

  /**
   * Internal call that hides a user as requester of the runs until the purge replaces it.
   * Repeating it keeps the first instant.
   * @param input User to erase.
   * @returns Since when the user is hidden.
   */
  @InternalHandler(EraseReportsUserDataCall)
  async eraseUserData(
    input: EraseReportsUserInput,
  ): Promise<HandlerResult<EraseReportsUserResult>> {
    const erasedAt = await this.eraseRequester.execute(input.user);
    return {
      outcome: CallOutcome.success({
        userId: input.user.userId,
        erasedAt: erasedAt.toISOString(),
      }),
    };
  }

  /**
   * Internal call that shows the requester again before the purge: the compensation of `eraseUserData` in the
   * account deletion saga.
   * @param input User to restore.
   * @returns Whether the user was still hidden.
   */
  @InternalHandler(RestoreReportsUserDataCall)
  async restoreUserData(
    input: RestoreReportsUserInput,
  ): Promise<HandlerResult<RestoreReportsUserResult>> {
    const restored = await this.restoreRequester.execute(input.user.userId);
    return {
      outcome: CallOutcome.success({ userId: input.user.userId, restored }),
    };
  }
}
