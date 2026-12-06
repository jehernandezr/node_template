import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { CallOutcome } from '@platform/primitives';
import {
  SuspendUserCall,
  ReactivateUserCall,
  GetUserProfileCall,
  EraseUserCall,
  RestoreUserCall,
  type EraseUserInput,
  type EraseUserResult,
  type GetUserProfileInput,
  type ReactivateUserInput,
  type RestoreUserInput,
  type RestoreUserResult,
  type SuspendUserInput,
  type UserCallResult,
  type UserProfile,
} from '@contracts/identity';
import { ChangeUserStatusUseCase } from '../application/use-cases/change-user-status.use-case.js';
import { EraseUserUseCase } from '../application/use-cases/erase-user.use-case.js';
import { RestoreUserUseCase } from '../application/use-cases/restore-user.use-case.js';
import { UserProfileView } from '../application/user-profile-view.js';
import { UserReader } from '../application/user-reader.js';

/** Internal calls of users: suspension, reactivation, profile and the deletion of the account deletion saga. */
@Injectable()
export class UsersInternalHandler {
  constructor(
    private readonly status: ChangeUserStatusUseCase,
    private readonly reader: UserReader,
    private readonly eraser: EraseUserUseCase,
    private readonly restorer: RestoreUserUseCase,
  ) {}

  /**
   * Internal call that suspends a user and revokes its sessions.
   * @param input User and reason.
   * @returns The outcome.
   */
  @InternalHandler(SuspendUserCall)
  async suspendUser(
    input: SuspendUserInput,
  ): Promise<HandlerResult<UserCallResult>> {
    return {
      outcome: CallOutcome.success(
        await this.status.suspend(input.userId, input.reason),
      ),
    };
  }

  /**
   * Internal call that reactivates a suspended user.
   * @param input User to reactivate.
   * @returns The outcome.
   */
  @InternalHandler(ReactivateUserCall)
  async reactivateUser(
    input: ReactivateUserInput,
  ): Promise<HandlerResult<UserCallResult>> {
    return {
      outcome: CallOutcome.success(await this.status.reactivate(input.userId)),
    };
  }

  /**
   * Answers another service with the profile of a user: email and its verification, display name, locale and status.
   * @param input User to read.
   * @returns The profile.
   */
  @InternalHandler(GetUserProfileCall)
  async getUserProfile(
    input: GetUserProfileInput,
  ): Promise<HandlerResult<UserProfile>> {
    const ref = await this.reader.requireRef(input.userId);
    return {
      outcome: CallOutcome.success(
        UserProfileView.of(await this.reader.getByRef(ref)),
      ),
    };
  }

  /**
   * Internal call that erases a user until the purge deletes its personal data.
   * @param input User to erase.
   * @returns Since when the user is erased.
   */
  @InternalHandler(EraseUserCall)
  async eraseUser(
    input: EraseUserInput,
  ): Promise<HandlerResult<EraseUserResult>> {
    return {
      outcome: CallOutcome.success(await this.eraser.execute(input.userId)),
    };
  }

  /**
   * Internal call that undoes the erase before the purge: the compensation of `eraseUser` in `DeleteAccount`.
   * @param input User to restore.
   * @returns Whether the user was still erased.
   */
  @InternalHandler(RestoreUserCall)
  async restoreUser(
    input: RestoreUserInput,
  ): Promise<HandlerResult<RestoreUserResult>> {
    const restored = await this.restorer.execute(input.userId);
    return {
      outcome: CallOutcome.success({ userId: input.userId, restored }),
    };
  }
}
