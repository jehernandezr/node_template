import { Module } from '@nestjs/common';
import { SagasController } from './handlers/sagas.controller.ts';

/** The status route of the sagas a user requested; starting and tracking them is `SagaManager` of `@platform/saga`. */
@Module({
  controllers: [SagasController],
})
export class SagasModule {}
