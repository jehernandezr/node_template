import { FixedClock, FixedRandomSource } from '@platform/kernel/test-utils';
import { FailureClassifier } from '@platform/primitives';
import {
  ResilienceRegistry,
  ResilienceRegistryFactory,
} from '@platform/resilience';

import { Global, Module } from '@nestjs/common';

/** Real resilience registry, available globally for the module tests. */
@Global()
@Module({
  providers: [
    {
      provide: ResilienceRegistry,
      useFactory: () =>
        new ResilienceRegistryFactory().create(
          {},
          {
            clock: new FixedClock(),
            random: new FixedRandomSource(),
            classifier: new FailureClassifier(),
          },
        ),
    },
  ],
  exports: [ResilienceRegistry],
})
export class ResilienceTestModule {}
