import { z } from 'zod';
import { IdSchema, TimestampSchema, UserRefSchema } from '@contracts/platform';
import { FilesLimits } from '../constants/files.constants.ts';
import { FileRejection, FileStatus, RecordClass } from '../enums/files.enum.ts';
import type {
  CreateUploadIntentRequest,
  EraseFilesUserInput,
  EraseFilesUserResult,
  RestoreFilesUserInput,
  RestoreFilesUserResult,
  StoreDocumentInput,
  FileLink,
  FileLinkHeader,
  FileRequest,
  StoredFileView,
  UploadIntent,
} from '../types/file.type.ts';

export const FileStatusSchema = z
  .enum(FileStatus)
  .describe('Lifecycle of a file.') satisfies z.ZodType<FileStatus>;

const FileNameSchema = z
  .string()
  .min(1)
  .max(FilesLimits.fileNameMax)
  .regex(/^[^\p{Cc}"\\/]+$/u);

const ContentTypeSchema = z
  .string()
  .max(FilesLimits.contentTypeMax)
  .regex(/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/);

const SizeSchema = z.int().min(1).max(FilesLimits.maxFileBytes);

const Sha256Schema = z
  .string()
  .regex(/^[A-Za-z0-9+/]{42}[AEIMQUYcgkosw048]=$/)
  .describe('Standard base64 of a SHA-256 digest.');

export const RecordClassSchema = z
  .enum(RecordClass)
  .describe(
    'Kind of legal record of a stored document, which sets its lock.',
  ) satisfies z.ZodType<RecordClass>;

export const FileRejectionSchema = z
  .enum(FileRejection)
  .describe('Why a file was rejected.') satisfies z.ZodType<FileRejection>;

export const StoredFileViewSchema = z
  .object({
    id: IdSchema,
    fileName: FileNameSchema,
    contentType: ContentTypeSchema,
    size: SizeSchema,
    status: FileStatusSchema,
    createdAt: TimestampSchema,
    readyAt: TimestampSchema.optional(),
    createdBy: UserRefSchema,
    sha256: Sha256Schema.optional(),
    deleteAfter: TimestampSchema.optional(),
    rejection: FileRejectionSchema.optional(),
    lockedUntil: TimestampSchema.optional(),
    recordClass: RecordClassSchema.optional(),
  })
  .describe(
    'Metadata of a file of the organization.',
  ) satisfies z.ZodType<StoredFileView>;

export const CreateUploadIntentRequestSchema = z
  .strictObject({
    fileName: FileNameSchema,
    contentType: ContentTypeSchema,
    size: SizeSchema,
    sha256: Sha256Schema.optional(),
    retentionDays: z.int().min(1).max(FilesLimits.retentionMaxDays).optional(),
  })
  .refine(
    (request) =>
      request.sha256 === undefined ||
      request.size <= FilesLimits.singleUploadMaxBytes,
    {
      path: ['sha256'],
      message: 'a file uploaded in parts takes no sha256',
    },
  )
  .describe(
    'Name, lowercase media type, exact size, optional SHA-256 (single uploads only) and optional retention of the file to upload.',
  ) satisfies z.ZodType<CreateUploadIntentRequest>;

export const FileLinkHeaderSchema = z
  .object({
    name: z.string().min(1).max(64),
    value: z.string().max(FilesLimits.contentTypeMax),
  })
  .describe(
    'A header the client sends with a link, with its exact value.',
  ) satisfies z.ZodType<FileLinkHeader>;

export const FileLinkSchema = z
  .object({
    url: z
      .string()
      .max(8192)
      .regex(/^https?:\/\//),
    method: z.enum(['GET', 'PUT']),
    headers: z.array(FileLinkHeaderSchema).max(8),
    expiresAt: TimestampSchema,
  })
  .describe(
    'Signed link for one upload or download, with the headers to send.',
  ) satisfies z.ZodType<FileLink>;

export const UploadIntentSchema = z
  .object({
    file: StoredFileViewSchema,
    upload: FileLinkSchema.optional(),
    parts: z
      .array(FileLinkSchema)
      .min(2)
      .max(FilesLimits.maxUploadParts)
      .optional(),
  })
  .describe(
    'The new file, pending its upload, and the link to upload it to or, for a large file, the link of each part in order.',
  ) satisfies z.ZodType<UploadIntent>;

export const FileRequestSchema = z
  .strictObject({ fileId: IdSchema })
  .describe('File addressed by its id.') satisfies z.ZodType<FileRequest>;

export const EraseFilesUserInputSchema = z
  .strictObject({ user: UserRefSchema })
  .describe(
    'User whose trace is anonymized in the files.',
  ) satisfies z.ZodType<EraseFilesUserInput>;

export const EraseFilesUserResultSchema = z
  .object({ userId: IdSchema, erasedAt: TimestampSchema })
  .describe(
    'Since when the user is hidden in the files, until the purge anonymizes it.',
  ) satisfies z.ZodType<EraseFilesUserResult>;

export const RestoreFilesUserInputSchema = z
  .strictObject({ user: UserRefSchema })
  .describe(
    'Erased user to show again in the files before the purge.',
  ) satisfies z.ZodType<RestoreFilesUserInput>;

export const RestoreFilesUserResultSchema = z
  .object({ userId: IdSchema, restored: z.boolean() })
  .describe(
    'Whether the user was still hidden in the files.',
  ) satisfies z.ZodType<RestoreFilesUserResult>;

export const StoreDocumentInputSchema = z
  .strictObject({
    tenantId: IdSchema,
    createdBy: UserRefSchema,
    fileName: FileNameSchema,
    contentType: ContentTypeSchema,
    contentBase64: z
      .base64()
      .min(1)
      .max(Math.ceil(FilesLimits.documentMaxBytes / 3) * 4),
    lockDays: z.int().min(1).max(FilesLimits.lockMaxDays).optional(),
    recordClass: RecordClassSchema.optional(),
  })
  .refine(
    (input) =>
      (input.lockDays === undefined) !== (input.recordClass === undefined),
    { message: 'Give either lockDays or recordClass.' },
  )
  .describe(
    'A document another service generated, its tenant, the person it is about and its compliance lock, in days or by kind of record.',
  ) satisfies z.ZodType<StoreDocumentInput>;
