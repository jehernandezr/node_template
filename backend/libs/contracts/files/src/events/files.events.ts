import { defineEvent } from '@contracts/platform';
import { FilesEvent } from '../enums/identifiers.enum.ts';
import {
  FileDeletedPayloadSchema,
  FileReadyPayloadSchema,
} from '../schemas/event.schema.ts';

export const FileReadyEvent = defineEvent({
  type: FilesEvent.FileReady,
  payload: FileReadyPayloadSchema,
  description: 'A file upload was accepted and its bytes can be read.',
});

export const FileDeletedEvent = defineEvent({
  type: FilesEvent.FileDeleted,
  payload: FileDeletedPayloadSchema,
  description: 'A file and its bytes were deleted.',
});
