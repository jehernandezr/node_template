import { defineQueue } from '@contracts/platform';
import { SagasQueue } from '../enums/identifiers.enum.ts';
import { StartSagaCommand } from './sagas.commands.ts';

/** Starts of sagas sent by the services. */
export const StartQueue = defineQueue({
  name: SagasQueue.Start,
  commands: [StartSagaCommand],
  description: 'Sagas to start, sent by the services that need them.',
});
