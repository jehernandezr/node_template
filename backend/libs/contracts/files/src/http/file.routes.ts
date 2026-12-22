import { Access, defineRoute, HttpMethod } from '@contracts/platform';
import { Permission, SessionGuardErrors } from '@contracts/identity';
import { PlatformErrorCode } from '@contracts/platform';
import { FilesErrorCode, FilesRoute } from '../enums/identifiers.enum.ts';
import {
  CreateUploadIntentRequestSchema,
  FileLinkSchema,
  FileRequestSchema,
  StoredFileViewSchema,
  UploadIntentSchema,
} from '../schemas/file.schema.ts';

/** `POST /v1/files/upload-intents`: registers a file and returns the link to upload it. */
export const CreateUploadIntentRoute = defineRoute({
  id: FilesRoute.CreateUploadIntent,
  method: HttpMethod.Post,
  path: '/v1/files/upload-intents',
  request: CreateUploadIntentRequestSchema,
  response: UploadIntentSchema,
  successStatus: 201,
  errors: [...SessionGuardErrors, PlatformErrorCode.ValidationInvalidInput],
  access: Access.authenticated({ permissions: [Permission.FilesWrite] }),
  description:
    'Registers a file pending its upload and returns a signed link the client uploads the bytes to directly or, above 100 MiB, one link per 16 MiB part.',
});

/** `POST /v1/files/{fileId}/complete`: checks the upload and accepts or rejects the file. */
export const CompleteUploadRoute = defineRoute({
  id: FilesRoute.CompleteUpload,
  method: HttpMethod.Post,
  path: '/v1/files/{fileId}/complete',
  request: FileRequestSchema,
  response: StoredFileViewSchema,
  errors: [
    ...SessionGuardErrors,
    FilesErrorCode.FileNotFound,
    FilesErrorCode.UploadMissing,
    FilesErrorCode.UploadMismatch,
    FilesErrorCode.UploadMalware,
  ],
  access: Access.authenticated({ permissions: [Permission.FilesWrite] }),
  description:
    'Joins the parts of a multipart upload, checks that the uploaded bytes have the declared size and type, and accepts the file or leaves it scanning for malware; repeating it returns the same file.',
});

/** `GET /v1/files/{fileId}`: metadata of a file. */
export const GetFileRoute = defineRoute({
  id: FilesRoute.GetFile,
  method: HttpMethod.Get,
  path: '/v1/files/{fileId}',
  request: FileRequestSchema,
  response: StoredFileViewSchema,
  errors: [...SessionGuardErrors, FilesErrorCode.FileNotFound],
  access: Access.authenticated({ permissions: [Permission.FilesRead] }),
  description: 'Returns the metadata of a file of the active tenant.',
});

/** `GET /v1/files/{fileId}/download-link`: short-lived link to read the bytes. */
export const GetDownloadLinkRoute = defineRoute({
  id: FilesRoute.GetDownloadLink,
  method: HttpMethod.Get,
  path: '/v1/files/{fileId}/download-link',
  request: FileRequestSchema,
  response: FileLinkSchema,
  errors: [
    ...SessionGuardErrors,
    FilesErrorCode.FileNotFound,
    FilesErrorCode.FileNotReady,
  ],
  access: Access.authenticated({ permissions: [Permission.FilesRead] }),
  description:
    'Returns a short-lived signed link that downloads the file as an attachment with its name.',
});

/** `DELETE /v1/files/{fileId}`: deletes a file and its bytes. */
export const DeleteFileRoute = defineRoute({
  id: FilesRoute.DeleteFile,
  method: HttpMethod.Delete,
  path: '/v1/files/{fileId}',
  request: FileRequestSchema,
  errors: [...SessionGuardErrors, FilesErrorCode.FileNotFound],
  access: Access.authenticated({ permissions: [Permission.FilesWrite] }),
  description: 'Deletes a file and its bytes.',
});
