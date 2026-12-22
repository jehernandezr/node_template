import { z } from 'zod';
import { IdSchema, TimestampSchema, UserRefSchema } from '@contracts/platform';
import { FilesLimits } from '../constants/files.constants.ts';
import type {
  FileDeletedPayload,
  FileReadyPayload,
  StorageObjectCreatedPayload,
} from '../types/event.type.ts';

export const FileReadyPayloadSchema = z
  .object({
    tenantId: IdSchema,
    fileId: IdSchema,
    contentType: z.string().max(FilesLimits.contentTypeMax),
    size: z.int().min(1).max(FilesLimits.maxFileBytes),
    createdBy: UserRefSchema,
    readyAt: TimestampSchema,
  })
  .describe(
    'A file upload was accepted.',
  ) satisfies z.ZodType<FileReadyPayload>;

export const FileDeletedPayloadSchema = z
  .object({ tenantId: IdSchema, fileId: IdSchema, deletedAt: TimestampSchema })
  .describe('A file was deleted.') satisfies z.ZodType<FileDeletedPayload>;

export const StorageObjectCreatedPayloadSchema = z
  .object({
    key: z.string().min(1).max(FilesLimits.storageKeyMax),
    size: z.int().min(0).max(FilesLimits.maxFileBytes),
  })
  .describe(
    'The storage created an object under a key.',
  ) satisfies z.ZodType<StorageObjectCreatedPayload>;
