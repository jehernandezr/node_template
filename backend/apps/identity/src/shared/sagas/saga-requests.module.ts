import { Module } from '@nestjs/common';
import { PlatformSagaRequests } from './platform-saga-requests.ts';
import { SagaRequests } from './saga-requests.ts';

/** The sagas identity asks for, for every module that starts or follows one. */
@Module({
  providers: [{ provide: SagaRequests, useClass: PlatformSagaRequests }],
  exports: [SagaRequests],
})
export class SagaRequestsModule {}
