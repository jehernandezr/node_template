import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantDirectoryDescribeCall,
  defineTenantSagasCall,
  defineTenantMoveCalls,
} from '@contracts/platform';
import { BackofficeApiLimits } from './constants/backoffice-api.constants.ts';
import {
  BackofficeApiCall,
  BackofficeApiRoute,
} from './enums/identifiers.enum.ts';
import {
  GetCompanyConsoleRoute,
  ListCompaniesRoute,
  ReactivateCompanyRoute,
  SuspendCompanyRoute,
} from './http/company.routes.ts';
import * as schemas from './schemas/index.ts';

/** The tenant move calls of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiTenantMoveCalls =
  defineTenantMoveCalls('backoffice-api');

/** The tenant directory calls of backoffice-api, with their exact type to register and call them. */
export const BackofficeApiTenantDirectoryCalls =
  defineTenantDirectoryCalls('backoffice-api');

/** The backoffice-api tenant directory describe call, with its exact type to register and call it. */
export const BackofficeApiTenantDirectoryDescribeCall =
  defineTenantDirectoryDescribeCall('backoffice-api');

/** The backoffice-api call that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const BackofficeApiTenantSagasCall =
  defineTenantSagasCall('backoffice-api');

/** Contract of the backoffice-api service. Its routes, events and errors are added here with their enums. */
export const backofficeApiContract = defineServiceContract({
  service: 'backoffice-api',
  description:
    'Backoffice BFF: reads the company list and console and changes company status through the internal API of every service for platform staff.',
  enums: { BackofficeApiCall, BackofficeApiRoute },
  constants: { BackofficeApiLimits },
  schemas: {
    ListCompaniesRequest: schemas.ListCompaniesRequestSchema,
    CompanyPage: schemas.CompanyPageSchema,
    ChangeCompanyStatusRequest: schemas.ChangeCompanyStatusRequestSchema,
    CompanyStatus: schemas.CompanyStatusSchema,
    GetCompanyConsoleRequest: schemas.GetCompanyConsoleRequestSchema,
    CompanyServicePlacement: schemas.CompanyServicePlacementSchema,
    CompanyServiceSagas: schemas.CompanyServiceSagasSchema,
    CompanyBilling: schemas.CompanyBillingSchema,
    CompanyConsole: schemas.CompanyConsoleSchema,
  },
  routes: {
    listCompanies: ListCompaniesRoute,
    getCompanyConsole: GetCompanyConsoleRoute,
    suspendCompany: SuspendCompanyRoute,
    reactivateCompany: ReactivateCompanyRoute,
  },
  calls: {
    ...BackofficeApiTenantMoveCalls,
    ...BackofficeApiTenantDirectoryCalls,
    tenantDirectoryDescribe: BackofficeApiTenantDirectoryDescribeCall,
    tenantSagas: BackofficeApiTenantSagasCall,
  },
});
