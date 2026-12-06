import type { z } from 'zod';
import { Compensation } from '../enums/compensation.enum.js';
import { ContractDefinitionError } from './contract-definition-error.js';
import { ERROR_CODE_PATTERN } from './error-catalog.js';

/** Retry policy of an idempotent call. */
export interface CallRetryPolicy {
  readonly maxAttempts: number;
  readonly baseMs: number;
  readonly maxMs: number;
}

interface CallSpecBase<I extends z.ZodType, O extends z.ZodType> {
  /** Stable, versioned identifier, for example `identity.sessions.revoke-for-user.v1`. */
  readonly id: string;
  readonly input: I;
  readonly output: O;
  readonly idempotent: boolean;
  readonly errors?: readonly string[];
  readonly timeoutMs?: number;
  readonly retry?: CallRetryPolicy;
  readonly description: string;
}

/** Call that modifies data and declares which call reverts it. */
interface CompensatedSpec {
  readonly mutating?: true;
  readonly compensatedBy: string;
  readonly compensationReason?: undefined;
}

/** Call that modifies data without compensation: the reason is required. */
interface UncompensatedSpec {
  readonly mutating?: true;
  readonly compensatedBy: Compensation.None;
  readonly compensationReason: string;
}

/** Read-only call. */
interface ReadOnlySpec {
  readonly mutating: false;
  readonly compensatedBy?: undefined;
  readonly compensationReason?: undefined;
}

export type CallSpec<I extends z.ZodType, O extends z.ZodType> = CallSpecBase<
  I,
  O
> &
  (CompensatedSpec | UncompensatedSpec | ReadOnlySpec);

/**
 * Internal call between services. `@platform/internal-api` registers it in the
 * router and calls it from the client exactly as declared here.
 */
export interface CallDefinition<
  I extends z.ZodType = z.ZodType,
  O extends z.ZodType = z.ZodType,
> {
  /** `service.entity.call.vN`. An incompatible change creates a `.vN+1` id. */
  readonly id: string;
  /** Version taken from the `.vN` suffix of the id. */
  readonly version: number;
  readonly input: I;
  readonly output: O;
  readonly idempotent: boolean;
  readonly mutating: boolean;
  readonly compensatedBy?: string;
  readonly compensationReason?: string;
  readonly errors: readonly string[];
  readonly timeoutMs?: number;
  readonly retry?: CallRetryPolicy;
  readonly description: string;
}

/**
 * `service.entity.call.vN`. The id is stored in the saga log and
 * in the idempotency keys, which is why the version is in the id from the start.
 */
const CALL_ID = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+\.v([1-9][0-9]*)$/;

/**
 * Declares an internal call. A call that modifies data declares
 * `compensatedBy`, or `Compensation.None` with a non-empty reason.
 */
export function defineCall<I extends z.ZodType, O extends z.ZodType>(
  spec: CallSpec<I, O>,
): CallDefinition<I, O> {
  const fail = (reason: string): never => {
    throw new ContractDefinitionError(`Call ${spec.id}: ${reason}`);
  };
  const match = CALL_ID.exec(spec.id);
  if (!match) fail('invalid id: expected service.entity.call.vN');
  if (!spec.description.trim()) fail('missing description');
  const mutating = spec.mutating ?? true;
  if (mutating) {
    if (!spec.compensatedBy?.trim()) {
      fail('a call that modifies data declares compensatedBy');
    }
    if (
      spec.compensatedBy === Compensation.None &&
      !spec.compensationReason?.trim()
    ) {
      fail('Compensation.None requires compensationReason');
    }
    if (spec.compensatedBy === spec.id) fail('it cannot compensate itself');
  } else if (spec.compensatedBy !== undefined) {
    fail('a read-only call does not declare a compensation');
  }
  if (spec.timeoutMs !== undefined && !(spec.timeoutMs > 0)) {
    fail('timeoutMs must be positive');
  }
  const errors = [...(spec.errors ?? [])];
  for (const code of errors) {
    if (!ERROR_CODE_PATTERN.test(code)) fail(`invalid code ${code}`);
  }
  if (new Set(errors).size !== errors.length) fail('duplicate codes');

  const definition: {
    -readonly [K in keyof CallDefinition<I, O>]: CallDefinition<I, O>[K];
  } = {
    id: spec.id,
    version: Number(match?.[2]),
    input: spec.input,
    output: spec.output,
    idempotent: spec.idempotent,
    mutating,
    errors: Object.freeze(errors),
    description: spec.description,
  };
  if (spec.compensatedBy !== undefined) {
    definition.compensatedBy = spec.compensatedBy;
  }
  if (spec.compensationReason !== undefined) {
    definition.compensationReason = spec.compensationReason;
  }
  if (spec.timeoutMs !== undefined) definition.timeoutMs = spec.timeoutMs;
  if (spec.retry !== undefined) definition.retry = Object.freeze(spec.retry);
  return Object.freeze(definition);
}

/** Input type of a call. */
export type CallInput<O extends CallDefinition> = z.input<O['input']>;

/** Output type of a call. */
export type CallOutput<O extends CallDefinition> = z.output<O['output']>;
