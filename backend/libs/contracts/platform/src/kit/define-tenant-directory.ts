import { TenantDirectoryLimits } from '../constants/tenant-directory.constants.js';
import { Compensation } from '../enums/compensation.enum.js';
import {
  TenantDirectoryAckSchema,
  TenantDirectoryEntrySchema,
  TenantDirectoryRefSchema,
} from '../schemas/tenant-directory.schema.js';
import { defineCall, type CallDefinition } from './define-call.js';

/** The two tenant directory calls of a service, with the keys its contract uses. */
export interface TenantDirectoryCalls {
  readonly tenantDirectoryPlace: CallDefinition<
    typeof TenantDirectoryEntrySchema,
    typeof TenantDirectoryAckSchema
  >;
  readonly tenantDirectoryRemove: CallDefinition<
    typeof TenantDirectoryRefSchema,
    typeof TenantDirectoryAckSchema
  >;
}

/**
 * Declares the `<service>.tenant-directory.{place,remove}.v1` calls that `@platform/tenant-move` registers in
 * each service that follows the placement identity chooses. The ids are built from the service name and the
 * `<S>Call` enum of each contract must repeat them.
 */
export function defineTenantDirectoryCalls(
  service: string,
): TenantDirectoryCalls {
  const id = (step: string) => `${service}.tenant-directory.${step}.v1`;
  return {
    tenantDirectoryPlace: defineCall({
      id: id('place'),
      input: TenantDirectoryEntrySchema,
      output: TenantDirectoryAckSchema,
      idempotent: true,
      compensatedBy: id('remove'),
      timeoutMs: TenantDirectoryLimits.placeTimeoutMs,
      description: `Records a new tenant in the ${service} shard directory with the region and groups identity chose; if it is already there, leaves it as is.`,
    }),
    tenantDirectoryRemove: defineCall({
      id: id('remove'),
      input: TenantDirectoryRefSchema,
      output: TenantDirectoryAckSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason:
        'Only runs as compensation of the creation, before the tenant has data: there is nothing to restore.',
      timeoutMs: TenantDirectoryLimits.removeTimeoutMs,
      description: `Removes from ${service} the directory row of a tenant whose creation is undone.`,
    }),
  };
}
