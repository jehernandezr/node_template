import {
  defineTenantDirectoryCalls,
  defineTenantDirectoryDescribeCall,
  defineTenantMoveCalls,
  defineTenantSagasCall,
} from '@contracts/platform';

/** The tenant move calls of sagas, with their exact type to register and call them. */
export const SagasTenantMoveCalls = defineTenantMoveCalls('sagas');

/** The tenant directory calls of sagas, with their exact type to register and call them. */
export const SagasTenantDirectoryCalls = defineTenantDirectoryCalls('sagas');

/** The sagas tenant directory describe call, with its exact type to register and call it. */
export const SagasTenantDirectoryDescribeCall =
  defineTenantDirectoryDescribeCall('sagas');

/** The call that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const SagasTenantSagasCall = defineTenantSagasCall('sagas');
