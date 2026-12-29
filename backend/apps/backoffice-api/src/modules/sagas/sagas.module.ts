import { Module } from '@nestjs/common';
import { InternalRegionSagas } from './adapters/internal-region-sagas.ts';
import { SagasController } from './handlers/sagas.controller.ts';
import { RegionSagas } from './ports/region-sagas.ts';

/** The sagas of the region, read through the internal API of the sagas service. */
@Module({
  controllers: [SagasController],
  providers: [{ provide: RegionSagas, useClass: InternalRegionSagas }],
})
export class SagasModule {}
