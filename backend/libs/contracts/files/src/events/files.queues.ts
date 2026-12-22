import { defineQueue } from '@contracts/platform';
import { FilesQueue } from '../enums/identifiers.enum.ts';
import { StorageObjectCreatedCommand } from './files.commands.ts';

/** Objects the files bucket reports as created, so files completes their uploads. */
export const FilesStorageQueue = defineQueue({
  name: FilesQueue.Storage,
  commands: [StorageObjectCreatedCommand],
  description:
    'Objects created in the files bucket, from its event notification.',
});
