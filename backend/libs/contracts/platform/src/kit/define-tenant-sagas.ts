import { TenantSagaLimits } from '../constants/tenant-sagas.constants.ts';
import { TenantDirectoryRefSchema } from '../schemas/tenant-directory.schema.ts';
import { TenantSagasSchema } from '../schemas/tenant-sagas.schema.ts';
import { defineCall, type CallDefinition } from './define-call.ts';

/**
 * Declares the read-only `<service>.sagas.list-unsettled.v1` call that `@platform/saga` registers in every
 * service: the sagas of a tenant that have not finished, read from its shard. The id is built from the service
 * name and the `<S>Call` enum of each contract must repeat it.
 * @param service Service name.
 * @returns The call.
 */
export function defineTenantSagasCall(
  service: string,
): CallDefinition<typeof TenantDirectoryRefSchema, typeof TenantSagasSchema> {
  return defineCall({
    id: `${service}.sagas.list-unsettled.v1`,
    input: TenantDirectoryRefSchema,
    output: TenantSagasSchema,
    idempotent: true,
    mutating: false,
    timeoutMs: TenantSagaLimits.listTimeoutMs,
    description: `Lists the sagas of a tenant in ${service} that have not finished, newest first, with their status and current step.`,
  });
}
