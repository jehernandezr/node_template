import { Module } from '@nestjs/common';
import { InternalServiceReconciliation } from './adapters/internal-service-reconciliation.ts';
import { ReconciliationUseCase } from './application/reconciliation.use-case.ts';
import { ReconciliationController } from './handlers/reconciliation.controller.ts';
import { ServiceReconciliation } from './ports/service-reconciliation.ts';

/** The reconciliation exceptions of the services that reconcile, worked through the internal API of each. */
@Module({
  controllers: [ReconciliationController],
  providers: [
    ReconciliationUseCase,
    { provide: ServiceReconciliation, useClass: InternalServiceReconciliation },
  ],
})
export class ReconciliationModule {}
