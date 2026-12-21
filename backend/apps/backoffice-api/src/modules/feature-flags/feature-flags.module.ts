import { Module } from '@nestjs/common';
import { InternalServiceFlags } from './adapters/internal-service-flags.ts';
import { FeatureFlagsUseCase } from './application/feature-flags.use-case.ts';
import { FeatureFlagsController } from './handlers/feature-flags.controller.ts';
import { ServiceFlags } from './ports/service-flags.ts';

/** The feature flag rules of each service, read and changed through the internal API of each. */
@Module({
  controllers: [FeatureFlagsController],
  providers: [
    FeatureFlagsUseCase,
    { provide: ServiceFlags, useClass: InternalServiceFlags },
  ],
})
export class FeatureFlagsModule {}
