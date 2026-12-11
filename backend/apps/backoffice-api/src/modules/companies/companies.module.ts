import { Module } from '@nestjs/common';
import { InternalCompanyActions } from './adapters/internal-company-actions.ts';
import { InternalCompanyPanels } from './adapters/internal-company-panels.ts';
import { ChangeCompanyStatusUseCase } from './application/change-company-status.use-case.ts';
import { GetCompanyConsoleUseCase } from './application/get-company-console.use-case.ts';
import { ListCompaniesUseCase } from './application/list-companies.use-case.ts';
import { CompaniesController } from './handlers/companies.controller.ts';
import { CompanyActions } from './ports/company-actions.ts';
import { CompanyPanels } from './ports/company-panels.ts';

/** The company list, console and status changes, each through the internal API of the service that owns the data. */
@Module({
  controllers: [CompaniesController],
  providers: [
    GetCompanyConsoleUseCase,
    ListCompaniesUseCase,
    ChangeCompanyStatusUseCase,
    { provide: CompanyActions, useClass: InternalCompanyActions },
    { provide: CompanyPanels, useClass: InternalCompanyPanels },
  ],
})
export class CompaniesModule {}
