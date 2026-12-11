import { Module } from '@nestjs/common';
import { InternalCompanyPanels } from './adapters/internal-company-panels.ts';
import { GetCompanyConsoleUseCase } from './application/get-company-console.use-case.ts';
import { ListCompaniesUseCase } from './application/list-companies.use-case.ts';
import { CompaniesController } from './handlers/companies.controller.ts';
import { CompanyPanels } from './ports/company-panels.ts';

/** The company list and console: each read from the internal API of the service that owns its data. */
@Module({
  controllers: [CompaniesController],
  providers: [
    GetCompanyConsoleUseCase,
    ListCompaniesUseCase,
    { provide: CompanyPanels, useClass: InternalCompanyPanels },
  ],
})
export class CompaniesModule {}
