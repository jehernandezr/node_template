import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { CallOutcome } from '@platform/primitives';
import {
  SuspendUserOperation,
  ReactivateUserOperation,
  GetUserProfileOperation,
  EraseUserOperation,
  type EraseUserInput,
  type EraseUserResult,
  type GetUserProfileInput,
  type ReactivateUserInput,
  type SuspendUserInput,
  type UserOperationResult,
  type UserProfile,
} from '@contracts/identity';
import { ChangeUserStatusUseCase } from '../../application/use-cases/change-user-status.use-case.js';
import { EraseUserUseCase } from '../../application/use-cases/erase-user.use-case.js';
import { UserProfileView } from '../../application/user-profile-view.js';
import { UserReader } from '../../application/user-reader.js';

/** Internal operations of users: suspension, reactivation, profile and the deletion of the account deletion saga. */
@Injectable()
export class UsersInternalOperations {
  constructor(
    private readonly status: ChangeUserStatusUseCase,
    private readonly reader: UserReader,
    private readonly eraser: EraseUserUseCase,
  ) {}

  /**
   * Internal operation that suspends a user and revokes its sessions.
   * @param input User and reason.
   * @returns The outcome.
   */
  @InternalHandler(SuspendUserOperation)
  async suspendUser(
    input: SuspendUserInput,
  ): Promise<HandlerResult<UserOperationResult>> {
    return {
      outcome: CallOutcome.success(
        await this.status.suspend(input.userId, input.reason),
      ),
    };
  }

  /**
   * Internal operation that reactivates a suspended user.
   * @param input User to reactivate.
   * @returns The outcome.
   */
  @InternalHandler(ReactivateUserOperation)
  async reactivateUser(
    input: ReactivateUserInput,
  ): Promise<HandlerResult<UserOperationResult>> {
    return {
      outcome: CallOutcome.success(await this.status.reactivate(input.userId)),
    };
  }

  /**
   * Answers another service with the profile of a user: email and its verification, display name, locale and status.
   * @param input User to read.
   * @returns The profile.
   */
  @InternalHandler(GetUserProfileOperation)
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
   * Internal operation that erases a user's personal data.
   * @param input User to erase.
   * @returns The outcome.
   */
  @InternalHandler(EraseUserOperation)
  async eraseUser(
    input: EraseUserInput,
  ): Promise<HandlerResult<EraseUserResult>> {
    return {
      outcome: CallOutcome.success(await this.eraser.execute(input.userId)),
    };
  }
}
