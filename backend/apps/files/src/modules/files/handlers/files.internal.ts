import { Injectable } from '@nestjs/common';
import {
  EraseFilesUserDataRpc,
  RestoreFilesUserDataRpc,
  type EraseFilesUserInput,
  type EraseFilesUserResult,
  type RestoreFilesUserInput,
  type RestoreFilesUserResult,
} from '@contracts/files';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { UserErasureCycle } from '@platform/persistence';
import { RpcOutcome } from '@platform/primitives';

/** Internal RPCs of files that account deletion calls: hide a user as uploader and show it again. */
@Injectable()
export class FilesInternalHandler {
  constructor(private readonly erasures: UserErasureCycle) {}

  /**
   * Marks the user erased in every shard; its files show the erased uploader until the purge.
   * @param input User to erase.
   * @returns Since when the user is hidden.
   */
  @InternalHandler(EraseFilesUserDataRpc)
  async eraseUserData(
    input: EraseFilesUserInput,
  ): Promise<HandlerResult<EraseFilesUserResult>> {
    return {
      outcome: RpcOutcome.success(await this.erasures.erase(input.user)),
    };
  }

  /**
   * Takes the erasure mark away before the purge.
   * @param input User to show again.
   * @returns Whether it was still hidden.
   */
  @InternalHandler(RestoreFilesUserDataRpc)
  async restoreUserData(
    input: RestoreFilesUserInput,
  ): Promise<HandlerResult<RestoreFilesUserResult>> {
    return {
      outcome: RpcOutcome.success(
        await this.erasures.restore(input.user.userId),
      ),
    };
  }
}
