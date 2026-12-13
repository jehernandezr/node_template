import { InMemoryMetrics } from '@platform/observability/test-utils';
import { Global, Module } from '@nestjs/common';
import { FakeCachePort } from '../../../__tests__/utils/fake-cache-port.ts';

/** Cache doubles available globally, so the module can inject them by class. */
@Global()
@Module({
  providers: [
    { provide: FakeCachePort, useFactory: () => new FakeCachePort() },
    {
      provide: InMemoryMetrics,
      useFactory: () => new InMemoryMetrics(),
    },
  ],
  exports: [FakeCachePort, InMemoryMetrics],
})
export class CacheTestModule {}
