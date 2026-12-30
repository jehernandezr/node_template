import type { RpcDefinition } from '@contracts/platform';
import { validateContract } from '@contracts/platform';
import { RpcOutcome, Deadline } from '@platform/primitives';
import type { ContractRegistry } from '../contract/contract-registry.ts';
import { IdempotencyKeyPolicy } from '../contract/idempotency-key-policy.ts';
import { InputViolation } from '../contract/input-violation.ts';
import { InternalApiReason } from '../contract/internal-api-reason.enum.ts';
import { RpcTenant } from '../contract/rpc-tenant.ts';
import type { RpcInputOf, RpcOutputOf } from '../contract/rpc-io.type.ts';
import type { RpcDescriptor } from '../contract/rpc-descriptor.ts';
import { InternalApiError } from '../errors/internal-api-error.ts';
import { InternalApiErrorCode } from '../errors/internal-api-error-code.enum.ts';
import { RpcAttempt } from './rpc-attempt.ts';
import type { RpcOptions } from './rpc-options.ts';
import type { Clock } from '@platform/kernel';
import type {
  RequestContextStore,
  TraceContextRestorer,
} from '@platform/observability';
import type { ResilienceRegistry } from '@platform/resilience';
import type { RpcResolver } from '../contract/rpc-resolver.ts';
import type { PayloadLimit } from '../contract/payload-limit.ts';
import type { Transport } from '../transport/transport.ts';
import type { RpcErrorTranslator } from './rpc-error-translator.ts';
import type { ClientOutcomeChecker } from './client-outcome-checker.ts';
import type { RpcPolicyResolver } from './rpc-policy-resolver.ts';

/** Collaborators of the `InternalClient`. */
export interface InternalClientCollaborators {
  readonly transport: Transport;
  readonly resilience: ResilienceRegistry;
  readonly resolver: RpcResolver;
  readonly policies: RpcPolicyResolver;
  readonly translator: RpcErrorTranslator;
  readonly checker: ClientOutcomeChecker;
  readonly restorer: TraceContextRestorer;
  /** Ambient request, whose tenant is stamped on an RPC that names none. */
  readonly context: RequestContextStore;
  readonly clock: Clock;
  readonly payload: PayloadLimit;
  /**
   * Catalog of the RPCs this client can call. If given, the
   * call must be registered; `callById` requires it.
   */
  readonly registry?: ContractRegistry;
}

/**
 * Typed client for internal RPCs. It validates before sending and leaves
 * retries, timeouts and the breaker to the `ResilienceRegistry`. It never throws
 * for contract problems: every result is an `RpcOutcome`.
 * - Invalid input: business error `PLATFORM.VALIDATION.INVALID_INPUT` with
 *   `details.fieldErrors` (`InputViolationOutcome`), without calling the transport. The
 *   router answers the same input with the same result.
 * - Invalid or too large output, or an undeclared business code: `protocol-violation`.
 * - Declared business error: `business-error`, never retried.
 * - Transport exceptions: classified with `FailureClassifier`.
 * - Expired or cancelled attempt: `uncertain`.
 * An idempotent RPC retries `transient-failure` and `uncertain` within
 * the deadline; the server deduplicates by idempotency key.
 */
export class InternalClient {
  constructor(private readonly collaborators: InternalClientCollaborators) {}

  /** Catalog of the RPCs this client can call, if it was given one. */
  get contracts(): ContractRegistry | null {
    return this.collaborators.registry ?? null;
  }

  /**
   * Calls an RPC declared with `defineRpc`. An RPC that
   * does not resolve (`InvalidCall`) or is not in the catalog
   * (`UnknownCall`) does not throw: the `InternalApiError` goes through
   * `translator.translate(error, { started: false })`, which converts it into
   * `protocol-violation` with its code.
   * The translator converts the contract error into its result; its output does not have the RPC type.
   * The output already went through `descriptor.output`, so its shape matches the RPC's.
   * @param call Call contract.
   * @param input Call input.
   * @param options Idempotency key, tenant and deadline.
   * @returns The outcome.
   */
  async call<S extends RpcDefinition>(
    call: S,
    input: RpcInputOf<S>,
    options: RpcOptions,
  ): Promise<RpcOutcome<RpcOutputOf<S>>> {
    let descriptor: RpcDescriptor;
    try {
      descriptor = this.descriptorFor(call);
    } catch (error) {
      return this.collaborators.translator.translate(error, {
        started: false,
      }) as RpcOutcome<RpcOutputOf<S>>;
    }
    return (await this.callDescriptor(
      descriptor,
      input,
      options,
    )) as RpcOutcome<RpcOutputOf<S>>;
  }

  /**
   * Calls a registered call by its id. Used by generic callers such as the saga engine.
   * @param callId RPC id.
   * @param input Call input.
   * @param options Idempotency key, tenant and deadline.
   * @returns The outcome.
   */
  callById(
    callId: string,
    input: unknown,
    options: RpcOptions,
  ): Promise<RpcOutcome<unknown>> {
    const registered = this.collaborators.registry?.get(callId) ?? null;
    if (registered === null) {
      return Promise.resolve(
        RpcOutcome.protocolViolation(
          InternalApiReason.UnknownCall,
          InternalApiErrorCode.UnknownCall,
        ),
      );
    }
    return this.callDescriptor(registered.descriptor, input, options);
  }

  /**
   * The tenant the RPC carries in `meta.tenantId`: the one the caller passes, else the input's top-level `tenantId`,
   * else the tenant of the ambient request. The server opens it for the handler, so an RPC that names one tenant in
   * its input never carries another in its metadata.
   */
  private stamped(input: unknown, options: RpcOptions): RpcOptions {
    const tenantId =
      options.tenantId ??
      RpcTenant.of(input) ??
      this.collaborators.context.current()?.tenantId ??
      null;
    return tenantId === null ? options : { ...options, tenantId };
  }

  private descriptorFor(call: RpcDefinition): RpcDescriptor {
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
   * The breaker is per service that owns the RPC; the registry decides the retry with `idempotent`.
   */
  private async callDescriptor(
    descriptor: RpcDescriptor,
    input: unknown,
    requested: RpcOptions,
  ): Promise<RpcOutcome<unknown>> {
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
      return RpcOutcome.protocolViolation(
        InternalApiReason.InvalidIdempotencyKey,
        InternalApiErrorCode.InvalidIdempotencyKey,
      );
    }
    const validation = validateContract(descriptor.input, input);
    if (!validation.ok) {
      return InputViolation.outcome(descriptor.id, validation.errors);
    }
    if (!payload.fits(input)) {
      return RpcOutcome.protocolViolation(
        InternalApiReason.PayloadTooLarge,
        InternalApiErrorCode.PayloadTooLarge,
      );
    }
    const metadata = descriptor.metadata;
    const deadline =
      options.deadline ?? Deadline.after(metadata.callBudgetMs(), clock);
    const attempt = new RpcAttempt(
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
