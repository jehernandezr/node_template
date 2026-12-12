import { Injectable } from '@nestjs/common';
import { InternalHandler } from '@platform/internal-api/nest';
import type { HandlerResult } from '@platform/internal-api';
import { RpcOutcome } from '@platform/primitives';
import {
  SuspendUserRpc,
  ReactivateUserRpc,
  GetUserProfileRpc,
  EraseUserRpc,
  RestoreUserRpc,
  type EraseUserInput,
  type EraseUserResult,
  type GetUserProfileInput,
  type ReactivateUserInput,
  type RestoreUserInput,
  type RestoreUserResult,
  type SuspendUserInput,
  type UserRpcResult,
  type UserProfile,
} from '@contracts/identity';
import { ChangeUserStatusUseCase } from '../application/change-user-status.use-case.ts';
import { EraseUserUseCase } from '../application/erase-user.use-case.ts';
import { RestoreUserUseCase } from '../application/restore-user.use-case.ts';
import { UserProfileView } from '../application/user-profile-view.ts';
import { UserReader } from '../application/user-reader.ts';

/** Internal RPCs of users: suspension, reactivation, profile and the deletion of the account deletion saga. */
@Injectable()
export class UsersInternalHandler {
  constructor(
    private readonly status: ChangeUserStatusUseCase,
    private readonly reader: UserReader,
    private readonly eraser: EraseUserUseCase,
    private readonly restorer: RestoreUserUseCase,
  ) {}

  /**
   * Internal RPC that suspends a user and revokes its sessions.
   * @param input User and reason.
   * @returns The outcome.
   */
  @InternalHandler(SuspendUserRpc)
  async suspendUser(
    input: SuspendUserInput,
  ): Promise<HandlerResult<UserRpcResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.status.suspend(input.userId, input.reason),
      ),
    };
  }

  /**
   * Internal RPC that reactivates a suspended user.
   * @param input User to reactivate.
   * @returns The outcome.
   */
  @InternalHandler(ReactivateUserRpc)
  async reactivateUser(
    input: ReactivateUserInput,
  ): Promise<HandlerResult<UserRpcResult>> {
    return {
      outcome: RpcOutcome.success(await this.status.reactivate(input.userId)),
    };
  }

  /**
   * Answers another service with the profile of a user: email and its verification, display name, locale and status.
   * @param input User to read.
   * @returns The profile.
   */
  @InternalHandler(GetUserProfileRpc)
  async getUserProfile(
    input: GetUserProfileInput,
  ): Promise<HandlerResult<UserProfile>> {
    const ref = await this.reader.requireRef(input.userId);
    return {
      outcome: RpcOutcome.success(
        UserProfileView.of(await this.reader.getByRef(ref)),
      ),
    };
  }

  /**
   * Internal RPC that erases a user until the purge deletes its personal data.
   * @param input User to erase.
   * @returns Since when the user is erased.
   */
  @InternalHandler(EraseUserRpc)
  async eraseUser(
    input: EraseUserInput,
  ): Promise<HandlerResult<EraseUserResult>> {
    return {
      outcome: RpcOutcome.success(await this.eraser.execute(input.userId)),
    };
  }

  /**
   * Internal RPC that undoes the erase before the purge: the compensation of `eraseUser` in `DeleteAccount`.
   * @param input User to restore.
   * @returns Whether the user was still erased.
   */
  @InternalHandler(RestoreUserRpc)
  async restoreUser(
    input: RestoreUserInput,
  ): Promise<HandlerResult<RestoreUserResult>> {
    const restored = await this.restorer.execute(input.userId);
    return {
      outcome: RpcOutcome.success({ userId: input.userId, restored }),
    };
  }
}
