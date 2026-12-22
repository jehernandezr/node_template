import {
  defineServiceContract,
  defineTenantDirectoryRpcs,
  defineTenantDirectoryDescribeRpc,
  defineTenantMoveRpcs,
  defineScheduledJobRpcs,
  defineFeatureFlagRpcs,
} from '@contracts/platform';
import { __Name__Rpc } from './enums/identifiers.enum.ts';

/** The tenant move RPCs of __name__, with their exact type to register and call them. */
export const __Name__TenantMoveRpcs = defineTenantMoveRpcs('__name__');

/** The tenant directory RPCs of __name__, with their exact type to register and call them. */
export const __Name__TenantDirectoryRpcs =
  defineTenantDirectoryRpcs('__name__');

/** The __name__ tenant directory describe call, with its exact type to register and call it. */
export const __Name__TenantDirectoryDescribeRpc =
  defineTenantDirectoryDescribeRpc('__name__');

/** The scheduled job RPCs of __name__, with their exact type to register and call them. */
export const __Name__ScheduledJobRpcs = defineScheduledJobRpcs('__name__');

/** The feature flag RPCs of __name__, with their exact type to register and call them. */
export const __Name__FeatureFlagRpcs = defineFeatureFlagRpcs('__name__');

/** Contract of the __name__ service. Its routes, events and errors are added here with their enums. */
export const __nameCamel__Contract = defineServiceContract({
  service: '__name__',
  description: 'The __name__ service.',
  enums: { __Name__Rpc },
  rpcs: {
    ...__Name__TenantMoveRpcs,
    ...__Name__TenantDirectoryRpcs,
    tenantDirectoryDescribe: __Name__TenantDirectoryDescribeRpc,
    ...__Name__ScheduledJobRpcs,
    ...__Name__FeatureFlagRpcs,
  },
});
