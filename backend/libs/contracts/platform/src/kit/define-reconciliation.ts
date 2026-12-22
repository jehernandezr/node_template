import { ReconciliationLimits } from '../constants/reconciliation.constants.ts';
import { Compensation } from '../enums/compensation.enum.ts';
import { EmptySchema } from '../schemas/empty.schema.ts';
import {
  ReconciliationExceptionAssignmentSchema,
  ReconciliationExceptionChangeSchema,
  ReconciliationExceptionListSchema,
  ReconciliationExceptionResolutionSchema,
} from '../schemas/reconciliation.schema.ts';
import { defineRpc, type RpcDefinition } from './define-rpc.ts';

/** The reconciliation exception RPCs of a service, with the keys its contract uses. */
export interface ReconciliationRpcs {
  readonly reconciliationExceptionsList: RpcDefinition<
    typeof EmptySchema,
    typeof ReconciliationExceptionListSchema
  >;
  readonly reconciliationExceptionAssign: RpcDefinition<
    typeof ReconciliationExceptionAssignmentSchema,
    typeof ReconciliationExceptionChangeSchema
  >;
  readonly reconciliationExceptionResolve: RpcDefinition<
    typeof ReconciliationExceptionResolutionSchema,
    typeof ReconciliationExceptionChangeSchema
  >;
}

/**
 * Declares the `<service>.reconciliation.exceptions-{list,assign,resolve}.v1` calls that the `@platform/service`
 * runtime answers from the `ReconciliationExceptions` of a service that reconciles. Only a service that runs
 * reconciliations adds them to its contract, and its `<S>Rpc` enum repeats the ids.
 * @param service Service name.
 * @returns The RPCs.
 */
export function defineReconciliationRpcs(service: string): ReconciliationRpcs {
  const id = (call: string) => `${service}.reconciliation.${call}.v1`;
  const compensationReason =
    'An operator corrects an owner by assigning again; a resolution is a note on a closed exception and the next run reopens nothing it does not see.';
  return {
    reconciliationExceptionsList: defineRpc({
      id: id('exceptions-list'),
      input: EmptySchema,
      output: ReconciliationExceptionListSchema,
      idempotent: true,
      mutating: false,
      timeoutMs: ReconciliationLimits.readTimeoutMs,
      description: `Lists the open reconciliation exceptions of ${service}, oldest first.`,
    }),
    reconciliationExceptionAssign: defineRpc({
      id: id('exceptions-assign'),
      input: ReconciliationExceptionAssignmentSchema,
      output: ReconciliationExceptionChangeSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason,
      timeoutMs: ReconciliationLimits.writeTimeoutMs,
      description: `Gives an open reconciliation exception of ${service} to a person.`,
    }),
    reconciliationExceptionResolve: defineRpc({
      id: id('exceptions-resolve'),
      input: ReconciliationExceptionResolutionSchema,
      output: ReconciliationExceptionChangeSchema,
      idempotent: true,
      compensatedBy: Compensation.None,
      compensationReason,
      timeoutMs: ReconciliationLimits.writeTimeoutMs,
      description: `Closes an open reconciliation exception of ${service} with what explains it.`,
    }),
  };
}
