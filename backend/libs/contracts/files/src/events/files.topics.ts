import { defineTopic } from '@contracts/platform';
import { FilesTopic } from '../enums/identifiers.enum.ts';
import { FileDeletedEvent, FileReadyEvent } from './files.events.ts';

/** Topic of the files events. Each service that attaches files subscribes its own queue. */
export const FilesEventsTopic = defineTopic({
  name: FilesTopic.Events,
  events: [FileReadyEvent, FileDeletedEvent],
  description:
    'Files events: accepted uploads and deletions. Each service subscribes its own queue.',
});
