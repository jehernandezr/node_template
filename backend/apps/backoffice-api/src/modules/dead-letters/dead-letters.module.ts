import { Module } from '@nestjs/common';
import { SqsDeadLetterQueues } from '@platform/adapters-aws';
import {
  DeadLetterQueues,
  InMemoryDeadLetterQueues,
} from '@platform/messaging';
import { DeadLettersUseCase } from './application/dead-letters.use-case.ts';
import { DeadLettersController } from './handlers/dead-letters.controller.ts';

/** The dead-letter queues of the region: SQS when the AWS adapter is enabled, none in memory otherwise. */
@Module({
  controllers: [DeadLettersController],
  providers: [
    DeadLettersUseCase,
    {
      provide: DeadLetterQueues,
      useFactory: (sqs: SqsDeadLetterQueues | undefined) =>
        sqs ?? new InMemoryDeadLetterQueues(),
      inject: [{ token: SqsDeadLetterQueues, optional: true }],
    },
  ],
  exports: [DeadLetterQueues],
})
export class DeadLettersModule {}
