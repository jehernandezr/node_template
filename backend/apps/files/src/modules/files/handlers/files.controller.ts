import { ActingMember, type Actor } from '@platform/auth';
import { CurrentActor, Endpoint, Input, Resource } from '@platform/http/nest';
import { IdempotencyKeyPolicy } from '@platform/http';
import {
  CompleteUploadRoute,
  CreateUploadIntentRoute,
  DeleteFileRoute,
  GetDownloadLinkRoute,
  GetFileRoute,
  type CreateUploadIntentRequest,
  type FileLink,
  type FileRequest,
  type StoredFileView,
  type UploadIntent,
} from '@contracts/files';
import { CompleteUploadUseCase } from '../application/complete-upload.use-case.ts';
import { CreateUploadIntentUseCase } from '../application/create-upload-intent.use-case.ts';
import { DeleteFileUseCase } from '../application/delete-file.use-case.ts';
import type { FileCommandInput } from '../application/file-command.input.ts';
import { GetDownloadLinkUseCase } from '../application/get-download-link.use-case.ts';
import { GetFileUseCase } from '../application/get-file.use-case.ts';

/** files HTTP resources, for the route tag. */
export enum FilesResource {
  Files = 'files',
}

/** The files routes of the contract. */
@Resource(FilesResource.Files)
export class FilesController {
  constructor(
    private readonly createIntent: CreateUploadIntentUseCase,
    private readonly completeUpload: CompleteUploadUseCase,
    private readonly getFile: GetFileUseCase,
    private readonly downloadLink: GetDownloadLinkUseCase,
    private readonly deleteFile: DeleteFileUseCase,
  ) {}

  /**
   * Registers a file and returns its upload link. A repeated `Idempotency-Key` returns the same intent.
   * @param input Name, type and size.
   * @param actor Signed-in member.
   * @returns The pending file and its link.
   */
  @Endpoint(CreateUploadIntentRoute, {
    idempotencyKey: IdempotencyKeyPolicy.Optional,
  })
  create(
    @Input() input: CreateUploadIntentRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<UploadIntent> {
    const member = ActingMember.of(actor);
    return this.createIntent.execute({
      tenantId: member.tenantId,
      actor: member.ref,
      fileName: input.fileName,
      contentType: input.contentType,
      size: input.size,
      ...(input.sha256 === undefined ? {} : { sha256: input.sha256 }),
      ...(input.retentionDays === undefined
        ? {}
        : { retentionDays: input.retentionDays }),
    });
  }

  /**
   * Accepts or rejects the upload of a file.
   * @param input File.
   * @param actor Signed-in member.
   * @returns The ready file.
   */
  @Endpoint(CompleteUploadRoute)
  complete(
    @Input() input: FileRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<StoredFileView> {
    return this.completeUpload.execute(FilesController.command(input, actor));
  }

  /**
   * Metadata of a file.
   * @param input File.
   * @returns Its view.
   */
  @Endpoint(GetFileRoute)
  get(@Input() input: FileRequest): Promise<StoredFileView> {
    return this.getFile.execute(input.fileId);
  }

  /**
   * Download link of a ready file.
   * @param input File.
   * @param actor Signed-in member.
   * @returns The link.
   */
  @Endpoint(GetDownloadLinkRoute)
  download(
    @Input() input: FileRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<FileLink> {
    return this.downloadLink.execute(FilesController.command(input, actor));
  }

  /**
   * Deletes a file and its bytes.
   * @param input File.
   * @param actor Signed-in member.
   */
  @Endpoint(DeleteFileRoute)
  async delete(
    @Input() input: FileRequest,
    @CurrentActor() actor: Actor | null,
  ): Promise<void> {
    await this.deleteFile.execute(FilesController.command(input, actor));
  }

  private static command(
    input: FileRequest,
    actor: Actor | null,
  ): FileCommandInput {
    const member = ActingMember.of(actor);
    return {
      tenantId: member.tenantId,
      actor: member.ref,
      fileId: input.fileId,
    };
  }
}
