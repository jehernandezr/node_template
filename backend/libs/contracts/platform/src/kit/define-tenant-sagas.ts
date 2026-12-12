import { TenantSagaLimits } from '../constants/tenant-sagas.constants.ts';
import { TenantDirectoryRefSchema } from '../schemas/tenant-directory.schema.ts';
import { TenantSagasSchema } from '../schemas/tenant-sagas.schema.ts';
import { defineRpc, type RpcDefinition } from './define-rpc.ts';

/**
 * Declares the read-only `<service>.sagas.list-unsettled.v1` call: the sagas of a tenant that have not finished. The
 * sagas service answers it. The id is built from the service name and the `<S>Call` enum of the contract must repeat
 * it.
 * @param service Service name.
 * @returns The RPC.
 */
export function defineTenantSagasRpc(
  service: string,
): RpcDefinition<typeof TenantDirectoryRefSchema, typeof TenantSagasSchema> {
  return defineRpc({
    id: `${service}.sagas.list-unsettled.v1`,
    input: TenantDirectoryRefSchema,
    output: TenantSagasSchema,
    idempotent: true,
    mutating: false,
    timeoutMs: TenantSagaLimits.listTimeoutMs,
    description: `Lists the sagas of a tenant in ${service} that have not finished, newest first, with their status and current step.`,
  });
}
