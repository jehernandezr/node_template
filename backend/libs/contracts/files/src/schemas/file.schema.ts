import { z } from 'zod';
import { IdSchema, TimestampSchema, UserRefSchema } from '@contracts/platform';
import { FilesLimits } from '../constants/files.constants.ts';
import { FileStatus } from '../enums/files.enum.ts';
import type {
  CreateUploadIntentRequest,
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
  })
  .describe(
    'Metadata of a file of the organization.',
  ) satisfies z.ZodType<StoredFileView>;

export const CreateUploadIntentRequestSchema = z
  .strictObject({
    fileName: FileNameSchema,
    contentType: ContentTypeSchema,
    size: SizeSchema,
  })
  .describe(
    'Name, lowercase media type and exact size of the file to upload.',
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
  .object({ file: StoredFileViewSchema, upload: FileLinkSchema })
  .describe(
    'The new file, pending its upload, and the link to upload it to.',
  ) satisfies z.ZodType<UploadIntent>;

export const FileRequestSchema = z
  .strictObject({ fileId: IdSchema })
  .describe('File addressed by its id.') satisfies z.ZodType<FileRequest>;
