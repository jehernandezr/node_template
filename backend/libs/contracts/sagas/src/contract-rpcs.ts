import {
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineTenantMoveRpcs,
  defineTenantSagasRpc,
} from '@contracts/platform';

/** The tenant move RPCs of sagas, with their exact type to register and call them. */
export const SagasTenantMoveRpcs = defineTenantMoveRpcs('sagas');

/** The tenant directory RPCs of sagas, with their exact type to register and call them. */
export const SagasTenantDirectoryRpcs = defineTenantDirectoryRpcs('sagas');

/** The sagas tenant directory describe RPC, with its exact type to register and call it. */
export const SagasTenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('sagas');

/** The RPC that lists a tenant's unsettled sagas, with its exact type to register and call it. */
export const SagasTenantSagasRpc = defineTenantSagasRpc('sagas');
