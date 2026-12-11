import {
  defineServiceContract,
  defineTenantDirectoryCalls,
  defineTenantDirectoryDescribeCall,
  defineTenantSagasCall,
  defineTenantMoveCalls,
} from '@contracts/platform';
import { __Name__Call } from './enums/identifiers.enum.ts';

/** The tenant move calls of __name__, with their exact type to register and call them. */
export const __Name__TenantMoveCalls = defineTenantMoveCalls('__name__');

/** The tenant directory calls of __name__, with their exact type to register and call them. */
export const __Name__TenantDirectoryCalls =
  defineTenantDirectoryCalls('__name__');

/** The __name__ tenant directory describe call, with its exact type to register and call it. */
export const __Name__TenantDirectoryDescribeCall =
  defineTenantDirectoryDescribeCall('__name__');

/** The __name__ call that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const __Name__TenantSagasCall = defineTenantSagasCall('__name__');

/** Contract of the __name__ service. Its routes, events and errors are added here with their enums. */
export const __nameCamel__Contract = defineServiceContract({
  service: '__name__',
  description: 'The __name__ service.',
  enums: { __Name__Call },
  calls: {
    ...__Name__TenantMoveCalls,
    ...__Name__TenantDirectoryCalls,
    tenantDirectoryDescribe: __Name__TenantDirectoryDescribeCall,
    tenantSagas: __Name__TenantSagasCall,
  },
});
