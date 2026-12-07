import { Module } from '@nestjs/common';
import { SagasController } from './handlers/sagas.controller.ts';

/** The status route of the sagas a user requested; starting and tracking them is `TrackedSagas` of `@platform/saga`. */
@Module({
  controllers: [SagasController],
})
export class SagasModule {}
