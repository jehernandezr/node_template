import { Module } from '@nestjs/common';
import { Clock, IdGenerator } from '@platform/kernel';
import { EnvelopeFactory } from '@platform/messaging';
import { CacheModule } from '@platform/cache/nest';
import { PersistenceModule } from '@platform/persistence/nest';
import { SagaModule } from '@platform/saga/nest';
import { ChangeSmokeOrderStatus } from './change-smoke-order-status.ts';
import { RegisterSmokeOrder } from './register-smoke-order.ts';
import { SmokeCacheNamespace } from './smoke-cache-namespace.enum.ts';
import { SmokeOrderCache } from './smoke-order-cache.ts';
import { SmokeOrderConsumer } from './smoke-order-consumer.ts';
import { SmokeOrderEntity } from './smoke-order.entity.ts';
import { SmokeOrderLedger } from './smoke-order-ledger.ts';
import { SmokeOrderMapper } from './smoke-order.mapper.ts';
import { SmokeOrderRepository } from './smoke-order.repository.ts';
import { SmokeStockHandlers } from './smoke-stock-handlers.ts';
import { SmokeWelcomeSaga } from './smoke-welcome-saga.ts';

/** Business module of the test: its per-tenant table, its cache, its saga and its pieces. */
@Module({
  imports: [
    PersistenceModule.forFeature({
      entities: [SmokeOrderEntity],
    }),
    CacheModule.forFeature({ namespace: SmokeCacheNamespace.Orders }),
    SagaModule.forFeature([SmokeWelcomeSaga]),
  ],
  providers: [
    SmokeOrderMapper,
    SmokeOrderRepository,
    {
      provide: EnvelopeFactory,
      useFactory: (clock: Clock, ids: IdGenerator) =>
        new EnvelopeFactory(clock, ids),
      inject: [Clock, IdGenerator],
    },
    RegisterSmokeOrder,
    ChangeSmokeOrderStatus,
    SmokeOrderCache,
    SmokeOrderConsumer,
    SmokeOrderLedger,
    SmokeStockHandlers,
  ],
  exports: [
    RegisterSmokeOrder,
    ChangeSmokeOrderStatus,
    SmokeOrderCache,
    SmokeOrderLedger,
    SmokeOrderRepository,
    SmokeStockHandlers,
  ],
})
export class SmokeOrdersModule {}
