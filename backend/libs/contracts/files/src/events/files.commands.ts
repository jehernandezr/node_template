import { defineCommand } from '@contracts/platform';
import { FilesCommand } from '../enums/identifiers.enum.ts';
import { StorageObjectCreatedPayloadSchema } from '../schemas/event.schema.ts';

/**
 * An object landed in the files bucket. No service sends it: the bucket's event notification does, through an
 * EventBridge rule that writes the CloudEvents envelope, so an upload completes even when the client never calls
 * complete.
 */
export const StorageObjectCreatedCommand = defineCommand({
  type: FilesCommand.StorageObjectCreated,
  payload: StorageObjectCreatedPayloadSchema,
  description:
    'An object was created in the files bucket; completes the upload it belongs to.',
});
