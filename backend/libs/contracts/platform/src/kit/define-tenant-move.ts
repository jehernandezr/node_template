import { Compensation } from '../enums/compensation.enum.ts';
import { TenantMoveLimits } from '../constants/tenant-move.constants.ts';
import {
  TenantMoveAckSchema,
  TenantMoveProgressSchema,
  TenantMoveRefSchema,
  TenantMoveVerificationSchema,
} from '../schemas/tenant-move.schema.ts';
import { defineCall, type CallDefinition } from './define-call.ts';

/** The five move calls of a service, with the keys its contract uses. */
export interface TenantMoveCalls {
  readonly tenantMoveSync: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveProgressSchema
  >;
  readonly tenantMoveFinalize: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveVerificationSchema
  >;
  readonly tenantMoveAbort: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveAckSchema
  >;
  readonly tenantMoveSwitch: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveAckSchema
  >;
  readonly tenantMoveCleanup: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveAckSchema
  >;
}

/**
 * Declares the `<service>.tenant-move.{sync,finalize,abort,switch,cleanup}.v1` calls
 * that `@platform/tenant-move` registers in each service. The ids are built from the
 * service name and the `<S>Call` enum of each contract must repeat them.
 */
export function defineTenantMoveCalls(service: string): TenantMoveCalls {
  const id = (step: string) => `${service}.tenant-move.${step}.v1`;
  const tenantMoveAbort = defineCall({
    id: id('abort'),
    input: TenantMoveRefSchema,
    output: TenantMoveAckSchema,
    idempotent: true,
    compensatedBy: Compensation.None,
    compensationReason:
      'Only runs as compensation of the copy: discards what was copied to the target and there is nothing to restore.',
    timeoutMs: TenantMoveLimits.abortTimeoutMs,
    description: `Cancels the move of a tenant and discards what was copied from ${service} to the target.`,
  });
  return {
    tenantMoveSync: defineCall({
      id: id('sync'),
      input: TenantMoveRefSchema,
      output: TenantMoveProgressSchema,
      idempotent: true,
      compensatedBy: id('abort'),
      timeoutMs: TenantMoveLimits.syncTimeoutMs,
      description: `Copies a batch of the tenant data in ${service} to the target while writes continue; the saga repeats until the round completes.`,
    }),
    tenantMoveFinalize: defineCall({
      id: id('finalize'),
      input: TenantMoveRefSchema,
      output: TenantMoveVerificationSchema,
      idempotent: true,
      compensatedBy: id('abort'),
      timeoutMs: TenantMoveLimits.finalizeTimeoutMs,
      description: `Copies the last round of ${service} with the tenant frozen and verifies counts and sums.`,
    }),
    tenantMoveAbort,
    tenantMoveSwitch: defineCall({
      id: id('switch'),
      input: TenantMoveRefSchema,
      output: TenantMoveAckSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason:
        'A forward-only step of the move saga: the tenant already lives in the target and it is retried until completed.',
      timeoutMs: TenantMoveLimits.switchTimeoutMs,
      description: `Points ${service} to the target of the moved tenant and reopens its writes.`,
    }),
    tenantMoveCleanup: defineCall({
      id: id('cleanup'),
      input: TenantMoveRefSchema,
      output: TenantMoveAckSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason:
        'Deletes from the source the data already moved once the grace period expires: it is not restored.',
      timeoutMs: TenantMoveLimits.cleanupTimeoutMs,
      description: `Deletes from ${service} the data of the moved tenant when the grace period ends.`,
    }),
  };
}
