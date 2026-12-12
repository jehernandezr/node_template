import { defineQueue } from '@contracts/platform';
import { SagasQueue } from '../enums/identifiers.enum.ts';
import { StartSagaCommand } from './sagas.commands.ts';

/** Retired with `StartSagaCommand`: starts of sagas that a service deployed before the change may still send. */
export const StartQueue = defineQueue({
  name: SagasQueue.Start,
  commands: [StartSagaCommand],
  description:
    'Retired: sagas to start, from services deployed before each one ran its own sagas.',
});
