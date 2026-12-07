import { Compensation } from '../enums/compensation.enum.ts';
import { TenantMoveLimits } from '../constants/tenant-move.constants.ts';
import {
  TenantMoveAckSchema,
  TenantMoveProgressSchema,
  TenantMoveRefSchema,
  TenantMoveReturnSchema,
  TenantMoveVerificationSchema,
} from '../schemas/tenant-move.schema.ts';
import { defineCall, type CallDefinition } from './define-call.ts';

/** The move calls of a service, with the keys its contract uses. */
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
  readonly tenantMovePoint: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveAckSchema
  >;
  readonly tenantMoveUnpoint: CallDefinition<
    typeof TenantMoveReturnSchema,
    typeof TenantMoveAckSchema
  >;
  readonly tenantMoveReopen: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveAckSchema
  >;
  readonly tenantMoveCleanup: CallDefinition<
    typeof TenantMoveRefSchema,
    typeof TenantMoveAckSchema
  >;
}

/**
 * Declares the `<service>.tenant-move.{sync,finalize,abort,point,unpoint,reopen,cleanup}.v1` calls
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
    tenantMovePoint: defineCall({
      id: id('point'),
      input: TenantMoveRefSchema,
      output: TenantMoveAckSchema,
      idempotent: true,
      compensatedBy: id('unpoint'),
      timeoutMs: TenantMoveLimits.pointTimeoutMs,
      description: `Points ${service} to the target of the moved tenant while its writes stay closed.`,
    }),
    tenantMoveUnpoint: defineCall({
      id: id('unpoint'),
      input: TenantMoveReturnSchema,
      output: TenantMoveAckSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason:
        'Only runs as compensation of pointing to the target: the tenant points to its source again and nothing was written to the target.',
      timeoutMs: TenantMoveLimits.pointTimeoutMs,
      description: `Points ${service} back to the source of the moved tenant while its writes stay closed.`,
    }),
    tenantMoveReopen: defineCall({
      id: id('reopen'),
      input: TenantMoveRefSchema,
      output: TenantMoveAckSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason:
        'A forward-only step of the move saga: the tenant writes to the target from then on and it is retried until completed.',
      timeoutMs: TenantMoveLimits.reopenTimeoutMs,
      description: `Reopens the writes of the moved tenant in ${service}, on the target.`,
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
