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
   * Internal call that replaces a user as requester of every run of the shard.
   * Repeating it changes nothing: the user no longer appears in any run.
   * @param input User to erase.
   * @returns How many runs changed, and their ids for the restore.
   */
  @InternalHandler(EraseReportsUserDataCall)
  async eraseUserData(
    input: EraseReportsUserInput,
  ): Promise<HandlerResult<EraseReportsUserResult>> {
    const erased = await this.eraseRequester.execute(input.user);
    const affectedRows = erased.reduce(
      (total, entry) => total + entry.runIds.length,
      0,
    );
    return {
      outcome: CallOutcome.success({
        userId: input.user.userId,
        affectedRows,
        erased,
      }),
    };
  }

  /**
   * Internal call that undoes the erase: the compensation of `eraseUserData` in the account deletion saga.
   * @param input User to restore and the runs the erase changed.
   * @returns How many runs changed.
   */
  @InternalHandler(RestoreReportsUserDataCall)
  async restoreUserData(
    input: RestoreReportsUserInput,
  ): Promise<HandlerResult<RestoreReportsUserResult>> {
    const affectedRows = await this.restoreRequester.execute(
      input.user,
      input.erased,
    );
    return {
      outcome: CallOutcome.success({ userId: input.user.userId, affectedRows }),
    };
  }
}
