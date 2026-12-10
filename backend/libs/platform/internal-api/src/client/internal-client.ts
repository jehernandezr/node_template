import type { CallDefinition } from '@contracts/platform';
import { validateContract } from '@contracts/platform';
import { CallOutcome, Deadline } from '@platform/primitives';
import type { ContractRegistry } from '../contract/contract-registry.ts';
import { IdempotencyKeyPolicy } from '../contract/idempotency-key-policy.ts';
import { InputViolation } from '../contract/input-violation.ts';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import { CallTenant } from '../contract/call-tenant.ts';
import type { CallInputOf, CallOutputOf } from '../contract/call-io.type.ts';
import type { CallDescriptor } from '../contract/call-descriptor.ts';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import { CallAttempt } from './call-attempt.ts';
import type { CallOptions } from './call-options.ts';
import type { InternalClientCollaborators } from './internal-client-collaborators.ts';

/**
 * Typed client for internal calls. It validates before sending and leaves
 * retries, timeouts and the breaker to the `ResilienceRegistry`. It never throws
 * for contract problems: every result is a `CallOutcome`.
 * - Invalid input: business error `PLATFORM.VALIDATION.INVALID_INPUT` with
 *   `details.fieldErrors` (`InputViolationOutcome`), without calling the transport. The
 *   router answers the same input with the same result.
 * - Invalid or too large output, or an undeclared business code: `protocol-violation`.
 * - Declared business error: `business-error`, never retried.
 * - Transport exceptions: classified with `FailureClassifier`.
 * - Expired or cancelled attempt: `uncertain`.
 * An idempotent call retries `transient-failure` and `uncertain` within
 * the deadline; the server deduplicates by idempotency key.
 */
export class InternalClient {
  constructor(private readonly collaborators: InternalClientCollaborators) {}

  /** Catalog of the calls this client can call, if it was given one. */
  get contracts(): ContractRegistry | null {
    return this.collaborators.registry ?? null;
  }

  /**
   * Calls a call declared with `defineCall`. A call that
   * does not resolve (`InvalidCall`) or is not in the catalog
   * (`UnknownCall`) does not throw: the `InternalApiError` goes through
   * `translator.translate(error, { started: false })`, which converts it into
   * `protocol-violation` with its code.
   * The translator converts the contract error into its result; its output does not have the call type.
   * The output already went through `descriptor.output`, so its shape matches the call's.
   * @param call Call contract.
   * @param input Call input.
   * @param options Idempotency key, tenant and deadline.
   * @returns The outcome.
   */
  async call<S extends CallDefinition>(
    call: S,
    input: CallInputOf<S>,
    options: CallOptions,
  ): Promise<CallOutcome<CallOutputOf<S>>> {
    let descriptor: CallDescriptor;
    try {
      descriptor = this.descriptorFor(call);
    } catch (error) {
      return this.collaborators.translator.translate(error, {
        started: false,
      }) as CallOutcome<CallOutputOf<S>>;
    }
    return (await this.callDescriptor(
      descriptor,
      input,
      options,
    )) as CallOutcome<CallOutputOf<S>>;
  }

  /**
   * Calls a registered call by its id. Used by generic callers such as the saga engine.
   * @param callId Call id.
   * @param input Call input.
   * @param options Idempotency key, tenant and deadline.
   * @returns The outcome.
   */
  callById(
    callId: string,
    input: unknown,
    options: CallOptions,
  ): Promise<CallOutcome<unknown>> {
    const registered = this.collaborators.registry?.get(callId) ?? null;
    if (registered === null) {
      return Promise.resolve(
        CallOutcome.protocolViolation(
          InternalApiReason.UnknownCall,
          InternalApiErrorCode.UnknownCall,
        ),
      );
    }
    return this.callDescriptor(registered.descriptor, input, options);
  }

  /**
   * The tenant the call carries in `meta.tenantId`: the one the caller passes, else the input's top-level `tenantId`,
   * else the tenant of the ambient request. The server opens it for the handler, so a call that names one tenant in
   * its input never carries another in its metadata.
   */
  private stamped(input: unknown, options: CallOptions): CallOptions {
    const tenantId =
      options.tenantId ??
      CallTenant.of(input) ??
      this.collaborators.context.current()?.tenantId ??
      null;
    return tenantId === null ? options : { ...options, tenantId };
  }

  private descriptorFor(call: CallDefinition): CallDescriptor {
    const descriptor = this.collaborators.resolver.resolve(call);
    const registry = this.collaborators.registry;
    if (registry === undefined) {
      return descriptor;
    }
    const registered = registry.get(descriptor.id);
    if (registered === null) {
      throw new InternalApiError(
        InternalApiErrorCode.UnknownCall,
        `Call "${descriptor.id}" is not in the client catalogue`,
      );
    }
    return registered.descriptor;
  }

  /**
   * The breaker is per service that owns the call; the registry decides the retry with `idempotent`.
   */
  private async callDescriptor(
    descriptor: CallDescriptor,
    input: unknown,
    requested: CallOptions,
  ): Promise<CallOutcome<unknown>> {
    const options = this.stamped(input, requested);
    const {
      payload,
      checker,
      restorer,
      transport,
      resilience,
      policies,
      translator,
      clock,
    } = this.collaborators;
    if (
      !IdempotencyKeyPolicy.isValid(options.idempotencyKey, options.tenantId)
    ) {
      return CallOutcome.protocolViolation(
        InternalApiReason.InvalidIdempotencyKey,
        InternalApiErrorCode.InvalidIdempotencyKey,
      );
    }
    const validation = validateContract(descriptor.input, input);
    if (!validation.ok) {
      return InputViolation.outcome(descriptor.id, validation.errors);
    }
    if (!payload.fits(input)) {
      return CallOutcome.protocolViolation(
        InternalApiReason.PayloadTooLarge,
        InternalApiErrorCode.PayloadTooLarge,
      );
    }
    const metadata = descriptor.metadata;
    const deadline =
      options.deadline ?? Deadline.after(metadata.callBudgetMs(), clock);
    const attempt = new CallAttempt(
      transport,
      checker,
      restorer,
      descriptor,
      input,
      options,
    );
    try {
      return await resilience.execute(
        policies.resolve(metadata),
        (signal, current) => attempt.run(signal, current),
        {
          idempotent: metadata.idempotent,
          deadline,
          dependencyKey: metadata.service(),
          ...(options.signal !== undefined && { signal: options.signal }),
        },
      );
    } catch (error) {
      return translator.translate(error, {
        started: attempt.started,
        ...(options.signal !== undefined && { signal: options.signal }),
      });
    }
  }
}
