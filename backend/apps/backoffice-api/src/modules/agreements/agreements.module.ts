import { Module } from '@nestjs/common';
import { InternalAgreementsCatalog } from './adapters/internal-agreements-catalog.ts';
import { AgreementsUseCase } from './application/agreements.use-case.ts';
import { AgreementsController } from './handlers/agreements.controller.ts';
import { AgreementsCatalog } from './ports/agreements-catalog.ts';

/** The agreements catalog, read and extended through the internal API of the agreements service. */
@Module({
  controllers: [AgreementsController],
  providers: [
    AgreementsUseCase,
    { provide: AgreementsCatalog, useClass: InternalAgreementsCatalog },
  ],
})
export class AgreementsModule {}
