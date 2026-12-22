import { Injectable } from '@nestjs/common';
import {
  EraseFilesUserDataRpc,
  RestoreFilesUserDataRpc,
  StoreDocumentRpc,
  type EraseFilesUserInput,
  type EraseFilesUserResult,
  type RestoreFilesUserInput,
  type RestoreFilesUserResult,
  type StoreDocumentInput,
  type StoredFileView,
} from '@contracts/files';
import type { HandlerResult } from '@platform/internal-api';
import { InternalHandler } from '@platform/internal-api/nest';
import { RequestContextStore } from '@platform/observability';
import { UserErasureCycle } from '@platform/persistence';
import { RpcOutcome } from '@platform/primitives';
import { StoreDocumentUseCase } from '../application/store-document.use-case.ts';

/**
 * Internal RPCs of files: account deletion hides a user as uploader and shows it again, and other services store the
 * documents they generate under a compliance lock.
 */
@Injectable()
export class FilesInternalHandler {
  constructor(
    private readonly erasures: UserErasureCycle,
    private readonly documents: StoreDocumentUseCase,
    private readonly context: RequestContextStore,
  ) {}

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

  /**
   * Stores a generated document, ready and locked, in the files of its tenant, with the person it is about as the
   * actor, so the audit columns name them and not the calling service.
   * @param input Tenant, author, name, type, base64 bytes and days of lock.
   * @returns The stored file.
   */
  @InternalHandler(StoreDocumentRpc)
  async storeDocument(
    input: StoreDocumentInput,
  ): Promise<HandlerResult<StoredFileView>> {
    const stored = await this.context.run(
      {
        ...this.context.current(),
        tenantId: input.tenantId,
        actorId: input.createdBy.userId,
      },
      () => this.documents.execute(input),
    );
    return { outcome: RpcOutcome.success(stored) };
  }
}
